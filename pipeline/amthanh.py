"""THƯ VIỆN ÂM THANH (chỉ nguồn CC0 — dùng tự do kể cả kiếm tiền, không sợ bản quyền):
- Hiệu ứng: Kenney (assets/sfx-kenney/<gói>/Audio/*.ogg, CC0 1.0)
- Nhạc nền: FreePD (assets/music-freepd/<thể loại>/*.mp3, CC0 1.0)

Mã âm thanh: "sfx:<đường dẫn trong sfx-kenney>" / "music:<đường dẫn trong music-freepd>". Danh sách ★ ưu tiên ở
project/_thu-vien-am-thanh/index.json; nhạc ★ được ưu tiên khi chọn nhạc nền (overlay.pick_track), hiệu ứng ★ được gợi ý
trước cho hoạt cảnh mới. Phục vụ file nghe thử qua /am-thanh/... (web.py).
"""
from __future__ import annotations

import json
import re
import time
from pathlib import Path

PACKS = {"impact-sounds": "Va chạm", "sci-fi-sounds": "Khoa học viễn tưởng", "interface-sounds": "Giao diện", "casino-audio": "Tiền, xu, bài",
         "rpg-audio": "Đồ vật, tiền xu", "digital-audio": "Điện tử", "ui-audio": "Nút bấm", "music-jingles": "Nhạc hiệu ngắn"}
MOODS = {"Comedy": "Hài", "Electronic": "Điện tử", "Epic": "Hùng tráng", "Horror": "Rùng rợn", "Miscellaneous": "Khác", "Romance": "Lãng mạn",
         "Scoring": "Nền phim", "Upbeat": "Sôi động", "World": "Dân tộc", "Zoned": "Thư giãn"}
# nhóm hiệu ứng theo tên file (để lọc + gợi ý cho hoạt cảnh)
SFX_KIND = [("no", "Nổ", ("explosion",)), ("sung", "Súng, tia", ("laser", "shot")), ("va-cham", "Va chạm", ("impact", "punch", "crash")),
            ("xu", "Tiền xu", ("coin", "chip", "handlecoins")), ("dong-co", "Động cơ", ("engine",)), ("cua", "Cửa", ("door",)),
            ("buoc-chan", "Bước chân", ("footstep",)), ("giao-dien", "Bấm, bật", ("click", "switch", "toggle", "select", "confirm", "drop", "maximize", "minimize", "back", "tick", "glass", "bong", "pluck", "scroll")),
            ("phep", "Phép, năng lượng", ("forcefield", "zap", "power", "phaser", "slime")), ("nhac-hieu", "Nhạc hiệu", ("jingle",))]


def _root(cfg) -> Path:
    return cfg.path("sfx_dir").parent


def _lib(cfg) -> Path:
    d = cfg.path("projects") / "_thu-vien-am-thanh"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _kind(stem: str) -> tuple[str, str]:
    low = stem.lower()
    for k, vi, kws in SFX_KIND:
        if any(w in low for w in kws):
            return k, vi
    return "khac", "Khác"


def _label(stem: str) -> str:
    s = re.sub(r"[_\-]+", " ", stem)
    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", s)
    return re.sub(r"\s+", " ", s).strip()


def scan(cfg, force: bool = False) -> dict:
    """Danh mục âm thanh (đệm vào _thu-vien-am-thanh/catalog.json; quét lại khi số file đổi)."""
    import soundfile as sf

    sdir, mdir = cfg.path("sfx_dir"), cfg.path("music_dir")
    files_s = sorted(sdir.glob("*/Audio/*.ogg")) + sorted(sdir.glob("*/Audio/*.wav"))
    files_m = sorted(mdir.glob("*/*.mp3"))
    cat = _lib(cfg) / "catalog.json"
    if cat.exists() and not force:
        try:
            c = json.loads(cat.read_text(encoding="utf-8"))
            if c.get("n") == len(files_s) + len(files_m):
                return c
        except ValueError:
            pass

    def dur(p: Path) -> float | None:
        try:
            return round(sf.info(str(p)).duration, 2)
        except Exception:  # noqa: BLE001
            return None

    items = []
    for p in files_s:
        rel = p.relative_to(sdir).as_posix()
        k, vi = _kind(p.stem)
        items.append({"id": f"sfx:{rel}", "type": "sfx", "name": _label(p.stem), "group": PACKS.get(rel.split("/")[0], rel.split("/")[0]),
                      "kind": k, "kindVi": vi, "secs": dur(p), "license": "CC0 1.0", "source": "Kenney (kenney.nl)",
                      "url": f"/am-thanh/{sdir.name}/{rel}"})
    for p in files_m:
        rel = p.relative_to(mdir).as_posix()
        mood = rel.split("/")[0]
        items.append({"id": f"music:{rel}", "type": "music", "name": p.stem, "group": MOODS.get(mood, mood), "mood": mood,
                      "secs": dur(p), "license": "CC0 1.0", "source": "FreePD (freepd.com)", "url": f"/am-thanh/{mdir.name}/{rel}"})
    c = {"n": len(files_s) + len(files_m), "scanned": time.time(), "items": items}
    cat.write_text(json.dumps(c, ensure_ascii=False), encoding="utf-8")
    return c


def favs(cfg) -> dict:
    f = _lib(cfg) / "index.json"
    try:
        d = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    except ValueError:
        d = {}
    return {"fav": list(d.get("fav") or [])}


def set_fav(cfg, iid: str, on: bool) -> dict:
    d = favs(cfg)
    s = [x for x in d["fav"] if x != iid]
    if on:
        s.append(iid)
    (_lib(cfg) / "index.json").write_text(json.dumps({"fav": s}, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"fav": s}


def path_of(cfg, iid: str) -> Path | None:
    """Mã âm thanh → file (chỉ trong thư mục CC0 của dự án)."""
    if iid.startswith("sfx:"):
        p = (cfg.path("sfx_dir") / iid[4:]).resolve()
        base = cfg.path("sfx_dir").resolve()
    elif iid.startswith("music:"):
        p = (cfg.path("music_dir") / iid[6:]).resolve()
        base = cfg.path("music_dir").resolve()
    else:
        return None
    return p if base in p.parents and p.is_file() else None


def fav_music(cfg) -> list[Path]:
    return [p for p in (path_of(cfg, i) for i in favs(cfg)["fav"] if i.startswith("music:")) if p]


def sfx_hint(cfg, n: int = 60) -> str:
    """Danh sách hiệu ứng gợi ý cho Claude khi tạo hoạt cảnh: ★ trước, rồi mỗi nhóm vài mẫu."""
    items = [x for x in scan(cfg)["items"] if x["type"] == "sfx"]
    fv = set(favs(cfg)["fav"])
    pick = [x for x in items if x["id"] in fv]
    for k, _vi, _kw in SFX_KIND:
        pick += [x for x in items if x["kind"] == k and x not in pick][:6]
    return "\n".join(f"  {x['id']}  ({x['kindVi']}, {x['secs'] or '?'} s)" for x in pick[:n])
