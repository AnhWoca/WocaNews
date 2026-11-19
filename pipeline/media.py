"""Các thao tác ffmpeg/âm thanh dùng chung."""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

SR = 48000


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", **kw)
    if r.returncode != 0:
        raise RuntimeError(f"Lệnh lỗi ({r.returncode}): {' '.join(map(str, cmd))}\n{r.stderr[-2000:]}")
    return r


def duration(path: Path) -> float:
    r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)])
    return float(json.loads(r.stdout)["format"]["duration"])


def extract_audio(video: Path, out: Path, sr: int = 16000) -> Path:
    run(["ffmpeg", "-v", "error", "-y", "-i", str(video), "-vn", "-ac", "1", "-ar", str(sr), str(out)])
    return out


def detect_scenes(video: Path, threshold: float = 0.12, min_len: float = 0.8) -> list[float]:
    """Trả về các mốc chuyển cảnh (giây) bằng bộ lọc scdet của ffmpeg."""
    r = subprocess.run(
        ["ffmpeg", "-v", "info", "-i", str(video), "-vf", f"scale=270:-2,scdet=threshold={threshold * 100}", "-an", "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    cuts: list[float] = []
    for m in re.finditer(r"lavfi\.scd\.time:\s*([\d.]+)", r.stderr):
        t = float(m.group(1))
        if not cuts or t - cuts[-1] >= min_len:
            cuts.append(t)
    return cuts


def grab_frame(video: Path, t: float, out: Path, width: int = 360) -> Path:
    run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", str(video), "-frames:v", "1", "-vf", f"scale={width}:-2", "-q:v", "4", str(out)])
    return out


def load_wav(path: Path, sr: int = SR) -> np.ndarray:
    a, s = sf.read(str(path), dtype="float32", always_2d=False)
    if a.ndim > 1:
        a = a.mean(axis=1)
    if s != sr:
        import soxr

        a = soxr.resample(a, s, sr)
    return a.astype(np.float32)


def save_wav(path: Path, a: np.ndarray, sr: int = SR) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(path), a, sr, subtype="PCM_16")
    return path


def trim_silence(a: np.ndarray, sr: int, min_gap: float, pad: float, threshold_db: float) -> tuple[np.ndarray, float]:
    """Cắt đầu/cuối lặng và rút mọi khoảng lặng > min_gap còn 2*pad. Trả (audio, số giây đã cắt)."""
    if len(a) == 0:
        return a, 0.0
    win = int(sr * 0.02)
    n = len(a) // win
    if n == 0:
        return a, 0.0
    frames = a[: n * win].reshape(n, win)
    rms = np.sqrt((frames**2).mean(axis=1) + 1e-12)
    db = 20 * np.log10(rms + 1e-9)
    voiced = db > threshold_db
    if not voiced.any():
        return a, 0.0
    idx = np.where(voiced)[0]
    first, last = idx[0], idx[-1]
    padw = max(1, int(pad / 0.02))
    keep = np.zeros(n, dtype=bool)
    keep[max(0, first - padw) : min(n, last + padw + 1)] = True
    # rút khoảng lặng bên trong
    gap_w = int(min_gap / 0.02)
    i = first
    while i <= last:
        if not voiced[i]:
            j = i
            while j <= last and not voiced[j]:
                j += 1
            if j - i > gap_w:
                keep[i + padw : j - padw] = False
            i = j
        else:
            i += 1
    out = frames[keep].reshape(-1)
    return out, (len(a) - len(out)) / sr


def atempo(a: np.ndarray, sr: int, speed: float, tmp: Path) -> np.ndarray:
    """Tăng tốc giữ cao độ (ffmpeg atempo)."""
    if abs(speed - 1) < 1e-3:
        return a
    src = save_wav(tmp.with_suffix(".in.wav"), a, sr)
    dst = tmp.with_suffix(".out.wav")
    run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-filter:a", f"atempo={speed:.4f}", str(dst)])
    return load_wav(dst, sr)


def envelope(a: np.ndarray, sr: int, fps: int) -> np.ndarray:
    """Độ mở miệng 0..1 mỗi khung hình từ âm lượng."""
    hop = sr / fps
    n = int(np.ceil(len(a) / hop))
    env = np.zeros(n, dtype=np.float32)
    for i in range(n):
        seg = a[int(i * hop) : int((i + 1) * hop)]
        env[i] = np.sqrt((seg**2).mean()) if len(seg) else 0
    ref = np.percentile(env[env > 0], 90) if (env > 0).any() else 1
    env = np.clip(env / (ref + 1e-9), 0, 1)
    env[env < 0.12] = 0
    return env


def measure_lufs(path: Path) -> dict:
    r = subprocess.run(
        ["ffmpeg", "-v", "info", "-i", str(path), "-af", "loudnorm=print_format=json", "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", r.stderr, re.S)
    if not m:
        return {}
    j = json.loads(m.group(0))
    return {"lufs": float(j["input_i"]), "true_peak": float(j["input_tp"]), "lra": float(j["input_lra"])}


def _ln_measure(src: Path, target: float, tp: float) -> dict:
    m = run(["ffmpeg", "-v", "info", "-y", "-i", str(src), "-af", f"loudnorm=I={target}:TP={tp}:LRA=11:print_format=json", "-f", "null", "-"])
    return json.loads(re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", m.stderr, re.S).group(0))


def _ln_apply(src: Path, dst: Path, j: dict, target: float, tp: float) -> None:
    flt = (
        f"loudnorm=I={target}:TP={tp}:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:"
        f"measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
    )
    run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", flt, "-ar", str(SR), str(dst)])


def loudnorm_2pass(src: Path, dst: Path, target: float, tp: float) -> dict:
    """Chuẩn hóa âm lượng 2 lượt (tuyến tính). Nếu đỉnh âm quá cao để tăng tới mục tiêu mà không vượt true peak,
    giới hạn đỉnh nhẹ trước (alimiter) rồi đo lại — thử tối đa 3 mức."""
    orig = src
    j0 = j = _ln_measure(src, target, tp)
    gain0 = target - float(j0["input_i"])
    for k in range(3):
        gain = target - float(j["input_i"])
        if float(j["input_tp"]) + gain <= tp:
            break
        # giới hạn từ file GỐC, mỗi lần chừa biên lớn hơn
        lim = min(1.0, max(0.0625, 10 ** ((tp - gain0 - 0.5 - 1.5 * k) / 20)))
        limited = dst.with_name(dst.stem + f".limited{k}.wav")
        run(["ffmpeg", "-v", "error", "-y", "-i", str(orig), "-af", f"alimiter=limit={lim:.4f}:attack=1:release=50:level=disabled", str(limited)])
        src = limited
        j = _ln_measure(src, target, tp)
    _ln_apply(src, dst, j, target, tp)
    return measure_lufs(dst)
