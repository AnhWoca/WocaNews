"""Nhận dạng giọng (faster-whisper) và đọc thoại (VieNeu-TTS), đều chạy offline trên CPU."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

import numpy as np

from .media import SR, load_wav, save_wav

_whisper: dict = {}
_tts = None
_kokoro = None


def whisper(cfg, model: str | None = None):
    from faster_whisper import WhisperModel

    a = cfg.raw["asr"]
    model = model or a["model"]
    if model not in _whisper:
        _whisper[model] = WhisperModel(model, device="cpu", compute_type=a.get("compute_type", "int8"))
    return _whisper[model]


def transcribe(cfg, wav: Path, language: str | None = None, model: str | None = None, prompt: str | None = None,
               vad: bool = True) -> dict:
    """Chép lời + mốc thời gian từng từ."""
    lang = None if language in (None, "auto") else language
    audio = load_wav(wav, 16000)  # tự giải mã, tránh lệ thuộc phiên bản PyAV
    segs, info = whisper(cfg, model).transcribe(audio, language=lang, word_timestamps=True, vad_filter=vad, beam_size=5,
                                               initial_prompt=prompt)
    out = []
    for s in segs:
        out.append(
            {
                "start": round(s.start, 3),
                "end": round(s.end, 3),
                "text": s.text.strip(),
                "words": [{"w": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)} for w in (s.words or [])],
            }
        )
    return {"language": info.language, "segments": out}


def tts_engine(cfg):
    global _tts
    if _tts is None:
        from vieneu import Vieneu

        t = cfg.raw["tts"]
        _tts = Vieneu(mode=t.get("mode", "v3turbo"), backend="onnx", precision=t.get("precision", "fp32"))
    return _tts


def kokoro_engine(cfg):
    """Kokoro-82M (Apache-2.0) qua kokoro-onnx (MIT) — TTS tiếng Anh offline."""
    global _kokoro
    if _kokoro is None:
        from kokoro_onnx import Kokoro

        from .config import ROOT

        d = ROOT / "models" / "kokoro"
        _kokoro = Kokoro(str(d / "kokoro-v1.0.onnx"), str(d / "voices-v1.0.bin"))
    return _kokoro


_zh_g2p = None


def zh_phonemes(text: str) -> str:
    """Chữ Hán → âm vị Kokoro bằng misaki[zh] (Apache-2.0) — bộ G2P chính thức mà các giọng zf_/zm_ của Kokoro v1.0 dùng khi huấn luyện."""
    global _zh_g2p
    if _zh_g2p is None:
        import logging

        import jieba

        jieba.setLogLevel(logging.WARNING)
        from misaki import zh

        _zh_g2p = zh.ZHG2P()
    ph, _ = _zh_g2p(text)
    return ph


_piper: dict = {}


def _piper_synth(cfg, text: str, voice: str, out: Path, speed: float | None = None) -> np.ndarray:
    """Piper (offline). `voice` dạng "đường/dẫn/model.onnx" hoặc "model.onnx+3" (+/- nửa cung để mỗi nhân vật một giọng)."""
    import re as _re
    import subprocess
    import wave

    from piper import PiperVoice

    from .config import ROOT

    m = _re.match(r"^(.*?)([+-]\d+(?:\.\d+)?)?$", voice)
    model, semis = m.group(1), float(m.group(2) or 0)
    mp = Path(model) if Path(model).is_absolute() else ROOT / model
    if str(mp) not in _piper:
        _piper[str(mp)] = PiperVoice.load(str(mp))
    raw = out.with_suffix(".piper.wav")
    from piper.config import SynthesisConfig

    speed = float(speed or cfg.raw.get("_tts_speed") or 1.0)  # >1 đọc nhanh hơn
    with wave.open(str(raw), "wb") as w:
        _piper[str(mp)].synthesize_wav(text, w, syn_config=SynthesisConfig(length_scale=1 / speed))
    flt = f"aresample={SR}"
    if semis:
        flt = f"rubberband=pitch={2 ** (semis / 12):.4f}:formant=preserved," + flt
    tmp = out.with_suffix(".pitch.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-af", flt, "-ac", "1", str(tmp)], check=True)
    a = load_wav(tmp)
    raw.unlink(missing_ok=True)
    tmp.unlink(missing_ok=True)
    return a


def synth(cfg, text: str, voice: str, cache_dir: Path, take: int = 0, engine: str = "vieneu", lang: str = "vi",
          speed: float = 1.0) -> Path:
    """Đọc một câu thành wav 48 kHz; có cache theo (bộ đọc, giọng, câu, lần đọc)."""
    spd = round(float(speed) * float(cfg.raw.get("_tts_speed") or 1.0), 3)  # tốc độ riêng câu này x tốc độ của nước
    key = hashlib.sha1(f"{engine}|{voice}|{text}|{take}|{spd if spd != 1 else 1}".encode("utf-8")).hexdigest()[:16]
    out = cache_dir / f"{key}.wav"
    if out.exists():
        return out
    if engine == "kokoro":
        import soxr

        if lang in ("zh", "cmn"):  # tiếng Trung: misaki[zh] (jieba + pypinyin) → âm vị đúng thanh điệu; espeak 'cmn' đọc sai thanh
            a, sr = kokoro_engine(cfg).create(zh_phonemes(text), voice=voice, speed=spd, is_phonemes=True)
        else:
            a, sr = kokoro_engine(cfg).create(text, voice=voice, speed=spd, lang="en-us" if lang == "en" else lang)
        a = soxr.resample(np.asarray(a, dtype=np.float32), sr, SR)
    elif engine == "piper":
        a = _piper_synth(cfg, text, voice, out, spd)
    else:
        a = tts_engine(cfg).infer(text, voice=voice)
        if abs(spd - 1) > 1e-3:  # VieNeu không có tham số tốc độ: kéo giãn giữ cao độ
            from .media import atempo

            a = atempo(np.asarray(a, dtype=np.float32), SR, max(0.5, spd), out.with_suffix(".spd"))
    save_wav(out, np.asarray(a, dtype=np.float32), SR)
    (cache_dir / f"{key}.json").write_text(json.dumps({"voice": voice, "text": text}, ensure_ascii=False), encoding="utf-8")
    return out


def align_words(cfg, wav: Path, text: str, offset: float) -> tuple[list[dict], str]:
    """Mốc từng chữ trong câu TTS: chạy whisper trên chính câu đó rồi khớp với chữ trong kịch bản.
    Trả (words, lời whisper nghe được) — lời nghe được dùng để soát TTS đọc sai."""
    words = text.split()
    # cache theo NỘI DUNG file âm thanh + câu: dựng lại không phải chạy whisper lần nữa
    key = hashlib.sha1(wav.read_bytes() + text.encode("utf-8")).hexdigest()[:20]
    cfile = wav.parent / f"{wav.stem}.align-{key}.json"
    if cfile.exists():
        res = json.loads(cfile.read_text(encoding="utf-8"))
    else:
        res = transcribe(cfg, wav, language=cfg.raw.get("_lang"))
        for old in wav.parent.glob(f"{wav.stem}.align-*.json"):
            old.unlink()
        cfile.write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")
    heard = " ".join(s["text"] for s in res["segments"]).strip()
    ww = [w for s in res["segments"] for w in s["words"] if w["w"]]
    dur = len(load_wav(wav)) / SR
    if ww and len(ww) == len(words):
        spans = [(w["start"], w["end"]) for w in ww]
    else:
        # chia theo độ dài chữ trong khoảng có tiếng
        t0 = ww[0]["start"] if ww else 0.0
        t1 = ww[-1]["end"] if ww else dur
        weights = np.array([max(1, len(w)) for w in words], dtype=float)
        edges = t0 + np.concatenate([[0], np.cumsum(weights)]) / weights.sum() * (t1 - t0)
        spans = [(edges[i], edges[i + 1]) for i in range(len(words))]
    return [{"w": w, "start": offset + s, "end": offset + e} for w, (s, e) in zip(words, spans)], heard


def best_take(cfg, text: str, voice: str, cache_dir: Path, max_takes: int = 3, good: float = 0.75,
              engine: str = "vieneu", lang: str = "vi") -> Path:
    """Đọc tối đa `max_takes` lần (TTS có lấy mẫu ngẫu nhiên), giữ lần whisper nghe giống kịch bản nhất."""
    from difflib import SequenceMatcher

    from .checks import norm

    # nhớ lần đọc đã chọn để dựng lại không phải cho whisper nghe lại
    pick_key = hashlib.sha1(f"pick|{engine}|{voice}|{text}|{max_takes}".encode("utf-8")).hexdigest()[:16]
    pick_file = cache_dir / f"{pick_key}.pick.json"
    if pick_file.exists():
        w = cache_dir / json.loads(pick_file.read_text(encoding="utf-8"))["wav"]
        if w.exists():
            return w
    best, best_sim = None, -1.0
    for take in range(max_takes):
        wav = synth(cfg, text, voice, cache_dir, take, engine, lang)
        if engine in ("kokoro", "piper"):  # tất định: đọc lại cũng y hệt
            return wav
        res = transcribe(cfg, wav, language=cfg.raw.get("_lang"))
        heard = " ".join(s["text"] for s in res["segments"])
        sim = SequenceMatcher(None, norm(heard), norm(text)).ratio()
        if sim > best_sim:
            best, best_sim = wav, sim
        if sim >= good:
            break
    pick_file.write_text(json.dumps({"wav": best.name, "sim": round(best_sim, 3)}), encoding="utf-8")
    return best
