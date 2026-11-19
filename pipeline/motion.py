"""Gói đồ họa chuyển động DÙNG CHUNG (quay thật, thu âm, tin tức): kiểm + xếp lịch beat, âm thanh theo chuyển động."""
from __future__ import annotations

from pathlib import Path

import numpy as np

from . import media

SR = media.SR
FPS = 30

TPLS = {"title", "counter", "steps", "compare", "quote", "bars", "icons", "chat", "terminal", "phones", "cta", "hud", "photo"}
FULL_ONLY = {"phones", "cta"}
PANEL_ONLY = {"hud"}
PANEL_H = {"hud": 200, "title": 260, "counter": 280, "chat": 300, "icons": 330, "compare": 330, "steps": 380, "bars": 380, "quote": 360, "terminal": 360,
           "photo": 560}


def plan_beats(raw: list[dict], words: list[dict], MG: dict, vdur: float, tf, start_f: int, placer, pub: Path, W: int, H: int,
               panel_y: float | None = None, video: bool = True):
    """Kiểm + xếp lịch beat: đúng mẫu, đủ dài, không chồng nhau, tổng toàn khung ≤ full_ratio, bảng nhỏ tránh mặt/phụ đề.
    placer=None → bảng nhỏ đặt cố định ở panel_y (video hoạt hình: thay chỗ thẻ thông tin). video=False → bỏ mẫu "phones".
    "photo": data.image phải là file đã tải (đã duyệt) trong public/, không có thì bỏ."""
    if not MG.get("enabled", True):
        return [], [], []
    flags, out, full_iv = [], [], []
    hook_end = start_f + 3 * FPS
    budget = MG.get("full_ratio", 0.4) * vdur * FPS
    used_full, drops = 0.0, 0
    last_end = -10 ** 9
    for b in sorted((x for x in raw if isinstance(x, dict)), key=lambda x: x.get("from", 0)):
        tpl, mode, a, z = b.get("tpl"), b.get("mode"), b.get("from"), b.get("to")
        if tpl not in TPLS or not isinstance(a, int) or not isinstance(z, int) or not (0 <= a <= z < len(words)):
            drops += 1
            continue
        mode = "full" if tpl in FULL_ONLY else "panel" if tpl in PANEL_ONLY else ("full" if mode == "full" else "panel")
        s0 = max(tf(words[a]["start"]), hook_end, last_end + int(0.8 * FPS))
        e0 = tf(words[z]["end"]) + 6
        lo, hi = (1.5, 5.0) if mode == "full" else (1.2, 3.5)
        e0 = min(max(e0, s0 + int(lo * FPS)), s0 + int(hi * FPS))
        if e0 - s0 < int(lo * FPS * 0.8):
            drops += 1
            continue
        data = dict(b.get("data") or {})
        if (tpl == "phones" and not video) or (tpl == "photo" and not (data.get("image") and (pub / data["image"]).exists())):
            drops += 1
            continue
        if mode == "full" and used_full + (e0 - s0) > budget:
            if tpl in FULL_ONLY:
                drops += 1
                continue
            mode = "panel"
        beat = {"tpl": tpl, "mode": mode, "start": int(s0), "end": int(e0), "data": data}
        if mode == "panel":
            ph = PANEL_H.get(tpl, 320)
            pos = placer.place(W * 0.78, ph, s0, e0, scales=(1.0, 0.85, 0.7)) if placer else (W / 2, panel_y or H * 0.22, 1.0)
            if pos:
                beat["y"] = round(pos[1])
            elif tpl not in PANEL_ONLY and used_full + (e0 - s0) <= budget:
                beat["mode"] = mode = "full"  # mặt quay sát, không còn chỗ cho bảng nhỏ → chuyển thành màn toàn khung
            else:
                drops += 1
                continue
        if mode == "full":
            used_full += e0 - s0
            full_iv.append((s0, e0))
        if tpl == "phones":
            times = [float(t) for t in (data.get("times") or []) if isinstance(t, (int, float))][:3] or [vdur * 0.2, vdur * 0.5, vdur * 0.8]
            imgs = []
            (pub / "beats").mkdir(exist_ok=True)
            for k, t in enumerate(times):
                dst = pub / "beats" / f"b{len(out)}_{k}.jpg"
                media.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{min(max(0.0, t), vdur - 0.1):.2f}", "-i", str(pub / "cut.mp4"), "-frames:v", "1",
                           "-vf", "scale=360:-2", "-q:v", "3", str(dst)])
                imgs.append(f"beats/{dst.name}")
            beat["data"]["images"] = imgs
        out.append(beat)
        last_end = e0
    if drops:
        flags.append(f"Bỏ {drops} đồ họa không hợp lệ/không còn chỗ/chồng lên nhau.")
    pct = used_full / max(1, vdur * FPS)
    if out:
        flags.append(f"Đồ họa: {len(out)} beat ({sum(1 for b in out if b['mode'] == 'full')} toàn khung = {pct:.0%} thời lượng, "
                     f"{sum(1 for b in out if b['mode'] == 'panel')} bảng nhỏ).")
    return out, full_iv, flags


def mix_beat_sfx(cfg, mix, beats: list[dict], MG: dict, work: Path) -> None:
    S = MG.get("sfx_files") or {}
    g = 10 ** (MG.get("sfx_gain_db", -16) / 20)
    cache: dict[str, np.ndarray] = {}

    def load(kind: str):
        if kind not in cache:
            src = cfg.path("sfx_dir") / S.get(kind, "")
            cache[kind] = media.load_wav(media.extract_audio(src, work / f"mg_{kind}.wav", SR)) * g if src.is_file() else np.zeros(1, np.float32)
        return cache[kind]

    def put(kind: str, t: float, gain: float = 1.0):
        a = load(kind) * gain
        i0 = int(max(0.0, t) * SR)
        j = min(len(mix), i0 + len(a))
        if j > i0:
            mix[i0:j] += a[: j - i0]

    for b in beats:
        s, e = b["start"] / FPS, b["end"] / FPS
        if b["mode"] == "full":
            put("whoosh_in", s - 0.12)
            put("whoosh_out", e - 0.05, 0.8)
        else:
            put("pop", s)
        if b["tpl"] in ("chat", "terminal"):  # tiếng gõ phím trong lúc chữ hiện dần
            t = s + 0.15
            while t < s + (e - s) * 0.65:
                put("type", t, 0.5)
                t += 0.085
        if b["tpl"] in ("counter", "steps", "icons", "hud"):
            put("tick", s + 0.25, 0.7)


