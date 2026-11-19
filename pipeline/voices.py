"""Giọng đọc chọn được khi tạo tin (offline): VieNeu-TTS (tiếng Việt) + Kokoro-82M (tiếng Anh).

Chỉ giữ các giọng phổ biến / được dùng nhiều (VieNeu: nhóm ⭐; Kokoro: nhóm điểm cao nhất), 5 nam + 5 nữ mỗi ngôn ngữ.
File nghe thử dựng SẴN một lần (`python -m pipeline.voices`) vào studio/web/public/voices/ → nghe thử tức thì, không phải chờ đọc.
"""
from __future__ import annotations

import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SAMPLE_DIR = ROOT / "studio" / "web" / "public" / "voices"
SAMPLE_TEXT = {
    "vi": "Đây là giọng nói sẽ được sử dụng để đọc tin tức trong video, bạn thấy giọng nói của tôi có hay không?",
    "en": "This is the voice that will be used to read the news in the video. Do you like how I sound?",
}
# giọng chọn sẵn ở hộp tạo (config gốc giữ nguyên để tin cũ dựng lại không đổi giọng)
DEFAULT = {"vi": "Hải Đăng", "en": "am_michael"}
# (mã giọng, tên hiện, giới tính, ghi chú)
VOICES: dict[str, list[tuple[str, str, str, str]]] = {
    # tiếng Việt: giọng miền Nam (người dùng chọn 2026-11-19) + giọng mặc định trước giờ Hải Đăng
    "vi": [
        ("Hải Đăng", "Hải Đăng", "male", "giọng đang dùng trước giờ"),  # mặc định (ngoại lệ: giọng Bắc)
        ("Minh Triết", "Minh Triết", "male", "Nam · tin tức"),
        ("Thái Sơn", "Thái Sơn", "male", "Nam · kể chuyện"),
        ("Đức Trí", "Đức Trí", "male", "Nam · đọc truyện"),
        ("Adam", "Adam", "male", "Nam · tự nhiên"),
        ("Thùy Dung", "Thùy Dung", "female", "Nam · tin tức"),
        ("Thục Đoan", "Thục Đoan", "female", "Nam · kể chuyện"),
        ("Mỹ Duyên", "Mỹ Duyên", "female", "Nam · đọc truyện"),
        ("Kim Thanh", "Kim Thanh", "female", "Nam · đọc truyện"),
    ],
    "en": [
        ("am_michael", "Michael", "male", "Mỹ · tin tức"),
        ("am_fenrir", "Fenrir", "male", "Mỹ · trầm"),
        ("am_puck", "Puck", "male", "Mỹ · vui"),
        ("bm_george", "George", "male", "Anh · điềm tĩnh"),
        ("bm_fable", "Fable", "male", "Anh · kể chuyện"),
        ("af_heart", "Heart", "female", "Mỹ · ấm"),
        ("af_bella", "Bella", "female", "Mỹ · tươi"),
        ("af_nicole", "Nicole", "female", "Mỹ · nhẹ"),
        ("af_sarah", "Sarah", "female", "Mỹ · rõ ràng"),
        ("bf_emma", "Emma", "female", "Anh · thanh lịch"),
    ],
}


def slug(s: str) -> str:
    s = unicodedata.normalize("NFD", s.replace("đ", "d").replace("Đ", "D")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def sample_file(lang: str, vid: str) -> str:
    return f"{lang}-{slug(vid)}.mp3"


def catalog(cfg) -> dict:
    """Cho giao diện: {lang: {default, voices: [{id, label, gender, note, sample}]}} — chỉ giọng có file nghe thử thì kèm đường dẫn."""
    out = {}
    for lang, vs in VOICES.items():
        default = DEFAULT.get(lang) or vs[0][0]
        items = []
        for vid, label, g, note in vs:
            f = SAMPLE_DIR / sample_file(lang, vid)
            items.append({"id": vid, "label": label, "gender": g, "note": note, "sample": f"/voices/{f.name}" if f.exists() else None})
        out[lang] = {"default": default, "voices": items}
    return out


def valid(lang: str, vid: str | None, cfg=None) -> bool:
    if not vid:
        return False
    if vid in [v[0] for v in VOICES.get(lang, [])]:
        return True
    try:
        return cfg is not None and vid == cfg.country(lang)["cast"]["lead"]["voice"]
    except Exception:  # noqa: BLE001
        return False


def build_samples(cfg, force: bool = False) -> list[Path]:
    """Đọc câu nghe thử cho mọi giọng (offline) → mp3 trong studio/web/public/voices (và web/dist/voices nếu đã build)."""
    import shutil
    import subprocess
    import tempfile

    from .speech import synth

    SAMPLE_DIR.mkdir(parents=True, exist_ok=True)
    done = []
    tmp = Path(tempfile.mkdtemp(prefix="woca-voices-"))
    for lang, vs in VOICES.items():
        engine = cfg.country(lang).get("tts_engine", "vieneu" if lang == "vi" else "kokoro")
        cfg.raw["_lang"], cfg.raw["_tts_speed"] = lang, cfg.country(lang).get("tts_speed", 1.0)
        for vid, label, _g, _n in vs:
            dst = SAMPLE_DIR / sample_file(lang, vid)
            if dst.exists() and not force:
                done.append(dst)
                continue
            print(f"• Đọc mẫu {lang} · {label}...", flush=True)
            wav = synth(cfg, SAMPLE_TEXT[lang], vid, tmp, 0, engine, lang)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", "loudnorm=I=-16:TP=-1.5", "-ac", "1",
                            "-b:a", "96k", str(dst)], check=True)
            done.append(dst)
    dist = ROOT / "studio" / "web" / "dist" / "voices"
    if dist.parent.exists():
        dist.mkdir(exist_ok=True)
        for f in done:
            shutil.copy2(f, dist / f.name)
    shutil.rmtree(tmp, ignore_errors=True)
    return done


if __name__ == "__main__":
    import os
    import sys

    os.environ.setdefault("HF_HUB_OFFLINE", "1")
    from .config import load_config

    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding="utf-8")
        except Exception:  # noqa: BLE001
            pass
    fs = build_samples(load_config(), "--force" in sys.argv)
    print(f"✓ {len(fs)} file nghe thử ở {SAMPLE_DIR}")
