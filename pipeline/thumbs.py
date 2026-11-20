"""Thumbnail + ảnh hook DÙNG CHUNG cho mọi skill.

Mỗi skill chỉ cần dựng một "cover spec" (tiêu đề, tông màu, nhân vật, hình minh họa) rồi gọi:
  - `cover_props(...)`  → đưa vào props của video (cảnh hook toàn màn hình ở đầu video)
  - `render_thumbs(...)` → xuất `thumbnail.jpg` (1280x720, YouTube) và `cover.jpg` (1080x1920, ảnh bìa Shorts/Reels/TikTok)
Tông màu theo skill/độ tuổi: kids (trẻ em, tươi sáng, hình minh họa to) · comic (hài, rực rỡ) · dark (chỉ khi thật cần).
"""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

from .config import ROOT

STUDIO = ROOT / "studio"
SIZES = {"thumbnail.jpg": (1280, 720), "cover.jpg": (1080, 1920)}


def clean_title(title: str, brand: str, latin_upper: bool = True) -> str:
    """Tiêu đề ngắn cho thumbnail: bỏ xuống dòng thừa, bỏ emoji, viết HOA (chữ Latin/Việt), cấm chữ thương hiệu."""
    t = re.sub(r"[\U0001F000-\U0001FAFF☀-➿]", "", title or "").strip()
    t = re.sub(r"\s+", " ", t.replace("\n", " ")).strip(" .…")
    if brand and brand.lower() in t.lower().replace(" ", ""):
        t = re.sub(re.escape(brand), "", t, flags=re.I).strip()
    if latin_upper and not re.search(r"[؀-ۿऀ-ॿ]", t):
        t = t.upper()
    words = t.split()
    if len(words) > 6:  # quá dài cho thumbnail: lấy cụm sau dấu "…"/"," cuối nếu có, không cắt cụt giữa câu
        tail = re.split(r"[…,:;]", t)[-1].strip()
        t = tail if 1 <= len(tail.split()) <= 5 else " ".join(words[:6])
    return t


def cover_spec(*, title: str, tone: str, style: str, lead: dict, emotion: str = "happy", action: str = "idle",
               second: dict | None = None, icons: list[dict] | None = None, sidekick: bool = False, buddy: dict | None = None,
               title_font: str, rtl: bool = False, brand: str) -> dict:
    return {"title": title, "tone": tone, "style": style, "lead": lead, "emotion": emotion, "action": action,
            "second": second, "icons": icons or None, "sidekick": sidekick, "buddy": buddy, "titleFont": title_font, "rtl": rtl,
            "brandText": brand}


def render_thumbs(cover: dict, public_dir: Path, out_dir: Path, work: Path, suffix: str = "") -> list[Path]:
    """Xuất ảnh tĩnh qua composition Remotion "Thumb" (font lấy từ public_dir). suffix: vd "_kawaii"."""
    out = []
    for base, (w, h) in SIZES.items():
        name = base.replace(".jpg", f"{suffix}.jpg")
        pj = work / f"thumb_{w}x{h}.json"
        pj.write_text(json.dumps({"width": w, "height": h, "fps": 24, "durationInFrames": 1, "cover": cover}, ensure_ascii=False),
                      encoding="utf-8")
        dst = out_dir / name
        r = subprocess.run(["npx.cmd", "remotion", "still", "src/index.ts", "Thumb", str(dst), f"--props={pj}",
                            f"--public-dir={public_dir}", "--jpeg-quality=92", "--log=error"],
                           cwd=STUDIO, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode != 0 or not dst.exists():
            raise RuntimeError(f"Không xuất được {name} (bước thumbnail): {(r.stderr or r.stdout)[-600:]}")
        out.append(dst)
    return out


def split_headline(text: str) -> tuple[str, str]:
    """Tiêu đề thẻ tin → (phần đầu chữ đen, phần sau chữ màu nhấn). Có dấu ':' → tách tại đó; không có → ~1/3 số chữ đầu."""
    t = re.sub(r"\s+", " ", (text or "").replace("\n", " ")).strip(" .…")
    words = t.split()
    if len(words) > 22:
        t = " ".join(words[:22]) + "…"
    if ":" in t[: max(4, len(t) * 2 // 3)]:
        a, b = t.split(":", 1)
        if a.strip() and b.strip():
            return a.strip() + ":", b.strip()
    words = t.split()
    k = max(1, min(len(words) - 1, round(len(words) * 0.35))) if len(words) > 1 else 0
    return " ".join(words[:k]), " ".join(words[k:])
