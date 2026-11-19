"""Kho hình dùng chung (Thư Viện Hình): hình minh họa vẽ bằng code từ video từ vựng → icon/hình dán cho mọi skill.

- Lưu ở project/_thu-vien-hinh/index.json: {"items": {id: {...}}}. id = "h_<tên>" (vd h_mango).
- Nguồn: (1) icon vẽ tay có sẵn trong studio/src/kids/icons.tsx (ICONS) → trạng thái "kept" ngay;
  (2) hình "art" Claude vẽ bằng khối cơ bản cho từ chưa có icon → "pending" cho tới khi người dùng bấm Giữ.
- Chỉ hình "kept" mới được đưa cho Claude chọn làm hình dán ở skill quay thật / thu âm / tin tức.
- Mọi hình đều vẽ bằng code (không ảnh AI, không tải từ web) → không vướng giấy phép.
"""
from __future__ import annotations

import json
import re
import time
import unicodedata
from pathlib import Path

from .config import ROOT

ICONS_TSX = ROOT / "studio" / "src" / "kids" / "icons.tsx"
STATUSES = ("pending", "kept", "dropped")
VI_BUILTIN = {
    "apple": "quả táo", "banana": "quả chuối", "orange": "quả cam", "grapes": "chùm nho", "watermelon": "dưa hấu",
    "strawberry": "dâu tây", "carrot": "cà rốt", "tomato": "cà chua", "corn": "bắp ngô", "bread": "bánh mì", "rice": "bát cơm",
    "noodles": "bát mì", "egg": "quả trứng", "milk": "sữa", "water": "nước", "juice": "nước ép", "cheese": "phô mai",
    "fish": "con cá", "chicken": "gà rán", "cake": "bánh kem", "cookie": "bánh quy", "ice_cream": "kem", "soup": "bát canh",
    "sandwich": "bánh kẹp",
}


def lib_dir(cfg) -> Path:
    d = cfg.path("projects") / "_thu-vien-hinh"
    d.mkdir(parents=True, exist_ok=True)
    return d


def load(cfg) -> dict:
    f = lib_dir(cfg) / "index.json"
    if f.exists():
        try:
            return json.loads(f.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            pass
    return {"items": {}}


def save(cfg, lib: dict) -> None:
    f = lib_dir(cfg) / "index.json"
    tmp = f.with_suffix(".tmp")
    tmp.write_text(json.dumps(lib, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(f)


def slug(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_")[:40]


def builtin_icons() -> list[str]:
    """Tên icon vẽ tay trong ICONS (đọc từ mã nguồn, không cần chạy Node)."""
    try:
        src = ICONS_TSX.read_text(encoding="utf-8")
    except OSError:
        return []
    m = re.search(r"export const ICONS[^{]*\{(.*?)\};", src, re.S)
    return re.findall(r"(\w+)\s*:", m.group(1)) if m else []


def _word_key(w: dict) -> str:
    k = slug(w.get("word", ""))
    if not k:  # tiếng Trung: dùng pinyin không dấu
        try:
            from pypinyin import lazy_pinyin

            k = slug("_".join(lazy_pinyin(w.get("word", ""))))
        except Exception:  # noqa: BLE001
            k = ""
    return k


def _vi(w: dict) -> str:
    m = (w.get("meanings") or {}).get("vi") or {}
    return (m.get("meaning") if isinstance(m, dict) else str(m or "")).strip()


def harvest(cfg, project: str | None = None) -> dict:
    """Gom hình từ vocab.json (một dự án hoặc tất cả). Trả {"added": n, "updated": n}."""
    lib = load(cfg)
    items = lib.setdefault("items", {})
    added = updated = 0
    now = int(time.time())
    for name in builtin_icons():
        iid = "h_" + name
        if iid in items and not items[iid].get("vi") and VI_BUILTIN.get(name):
            items[iid]["vi"] = VI_BUILTIN[name]
            updated += 1
        if iid not in items:
            items[iid] = {"id": iid, "kind": "icon", "icon": name, "en": name.replace("_", " "), "vi": VI_BUILTIN.get(name, ""), "tags": [],
                          "status": "kept", "from": ["icons.tsx"], "added": now}
            added += 1
    root = cfg.path("projects")
    files = [root / project / "vocab.json"] if project else sorted(root.glob("*/vocab.json"))
    for vj in files:
        if not vj.exists():
            continue
        try:
            data = json.loads(vj.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            continue
        pname = vj.parent.name
        for w in data.get("words", []):
            vi = _vi(w)
            icon = w.get("icon")
            if icon and f"h_{icon}" in items:  # icon có sẵn: bổ sung tên tiếng Việt / từ gốc
                it = items[f"h_{icon}"]
                if vi and not it.get("vi"):
                    it["vi"] = vi
                    updated += 1
                if pname not in it["from"]:
                    it["from"].append(pname)
                continue
            art = w.get("art")
            if not art or not isinstance(art, list):
                continue
            key = _word_key(w)
            if not key:
                continue
            iid = "h_" + key
            if iid in items:
                if pname not in items[iid]["from"]:
                    items[iid]["from"].append(pname)
                continue
            items[iid] = {"id": iid, "kind": "art", "art": art, "word": w.get("word", ""), "en": w.get("word", "") if slug(w.get("word", "")) else key,
                          "vi": vi, "tags": [], "status": "pending", "from": [pname], "added": now}
            added += 1
    save(cfg, lib)
    return {"added": added, "updated": updated, "total": len(items)}


def set_status(cfg, iid: str, status: str, vi: str | None = None) -> dict:
    if status not in STATUSES:
        raise ValueError(f"trạng thái không hợp lệ: {status}")
    lib = load(cfg)
    it = lib.get("items", {}).get(iid)
    if not it:
        raise KeyError(iid)
    it["status"] = status
    if vi is not None:
        it["vi"] = vi.strip()
    save(cfg, lib)
    return it


def kept(cfg) -> dict[str, dict]:
    return {k: v for k, v in load(cfg).get("items", {}).items() if v.get("status") == "kept"}


def prompt_list(cfg, limit: int = 80) -> str:
    """Danh sách cho Claude: "h_mango (quả xoài)" — chỉ hình đã giữ."""
    out = []
    for k, v in list(kept(cfg).items())[:limit]:
        label = v.get("vi") or v.get("en") or ""
        out.append(f"{k} ({label})" if label else k)
    return ", ".join(out)


def names(cfg) -> set[str]:
    return set(kept(cfg))


def props_for(cfg, used: list[str], also: set[str] | None = None) -> dict:
    """Bản đồ id → {icon, art} cho các hình được dùng (nhúng vào props composition).
    also = hình MỚI vẽ trong chính video này (đang chờ duyệt) — video này vẫn dùng được."""
    items = load(cfg).get("items", {})
    ok = {i for i, v in items.items() if v.get("status") == "kept"} | (also or set())
    return {i: {"icon": items[i].get("icon"), "art": items[i].get("art")} for i in dict.fromkeys(used) if i in ok and i in items}


def clean_art(art) -> list[dict] | None:
    """Kiểm hình khối cơ bản (khung 200x200) do Claude vẽ: chỉ ellipse/rect/poly, số hợp lệ, màu #hex, 2–14 hình."""
    if not isinstance(art, list):
        return None
    out = []
    num = lambda x: isinstance(x, (int, float)) and -50 <= x <= 250  # noqa: E731
    for s in art[:14]:
        if not isinstance(s, dict) or not re.fullmatch(r"#[0-9a-fA-F]{6}", str(s.get("fill", ""))):
            continue
        if s.get("t") == "ellipse" and all(num(s.get(k)) for k in ("cx", "cy", "rx", "ry")):
            out.append({k: s[k] for k in ("t", "cx", "cy", "rx", "ry", "fill")})
        elif s.get("t") == "rect" and all(num(s.get(k)) for k in ("x", "y", "w", "h")):
            out.append({**{k: s[k] for k in ("t", "x", "y", "w", "h", "fill")}, **({"r": s["r"]} if num(s.get("r")) else {})})
        elif s.get("t") == "poly" and isinstance(s.get("p"), list) and 3 <= len(s["p"]) <= 40 and all(
                isinstance(q, list) and len(q) == 2 and num(q[0]) and num(q[1]) for q in s["p"]):
            out.append({"t": "poly", "p": s["p"], "fill": s["fill"]})
    return out if len(out) >= 2 else None


def add_art(cfg, key: str, art, vi: str, project: str, skill: str) -> str | None:
    """Thêm hình MỚI (Claude vẽ trong một video bất kỳ skill) vào kho, trạng thái chờ duyệt. Trả id h_<tên> (hoặc None nếu hình hỏng)."""
    name = slug(key[2:] if key.startswith("h_") else key)
    if not name:
        return None
    iid = "h_" + name
    lib = load(cfg)
    items = lib.setdefault("items", {})
    if iid in items:  # đã có (vd icon vẽ sẵn) → dùng lại, chỉ ghi thêm nguồn
        if project not in items[iid].setdefault("from", []):
            items[iid]["from"].append(project)
            save(cfg, lib)
        return iid
    a = clean_art(art)
    if not a:
        return None
    items[iid] = {"id": iid, "kind": "art", "art": a, "word": name.replace("_", " "), "en": name.replace("_", " "), "vi": (vi or "").strip(),
                  "tags": [skill], "status": "pending", "from": [project], "added": int(time.time())}
    save(cfg, lib)
    return iid
