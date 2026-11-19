"""Thư Viện Bối Cảnh: bối cảnh vẽ bằng code dạng CÔNG THỨC LỚP (studio/src/components/SceneDraw.tsx).

- 54 bối cảnh dựng sẵn ở studio/src/components/scenes.json (bình minh, hoàng hôn, trăng lên/lặn, đêm, thiên nhiên, đô thị, trong nhà…).
- Video mới cần bối cảnh chưa có → Claude VẼ MỚI trong mục "new_scenes" (id s_<tên>) → lưu vào project/_thu-vien-boi-canh/index.json,
  dùng ngay trong video đó và TỰ ĐỘNG có cho mọi video sau (lời nhắc liệt kê cả bối cảnh trong thư viện).
- Mọi hình vẽ bằng code (không ảnh AI, không tải từ web).
"""
from __future__ import annotations

import json
import re
import time
from pathlib import Path

from .config import ROOT

BUILTIN_JSON = ROOT / "studio" / "src" / "components" / "scenes.json"
LAYER_TYPES = {"sky", "sun", "moon", "stars", "clouds", "mountains", "hills", "water", "ground", "wall", "floor", "trees", "buildings",
               "houses", "window", "shelves", "lanterns", "road", "rails", "bridge", "boats", "waterfall", "planet", "stage", "frames",
               "rocks", "flowers", "rect", "ellipse", "poly"}

NEW_SCENE_RULE = (
    ' Không có bối cảnh nào hợp nội dung? VẼ BỐI CẢNH MỚI: dùng tên "s_<tên_tiếng_anh>" làm scene/setting và khai báo ở GỐC file JSON mục '
    '"new_scenes": {"s_<tên>": {"vi": "mô tả tiếng Việt ngắn", "layers": [...]}} — khung 1080x1920, mặt đất y=1360, vẽ từ sau ra trước. '
    'Lớp: {"t":"sky","top":"#hex","bottom":"#hex"} · {"t":"sun"|"moon","x","y","r","motion":"rise|set|none","phase":"crescent"?} · '
    '{"t":"stars","n"} · {"t":"clouds","n","y":[a,b],"color"} · {"t":"mountains","n","base","h":[a,b],"color","snow":true?} · '
    '{"t":"hills","base","amp","color"} · {"t":"water","y","color"} · {"t":"ground","y"?,"color","edge"?} · {"t":"wall","color"} · '
    '{"t":"floor","y"?,"color"} · {"t":"trees","n","base","size":[a,b],"colors":[..],"kind":"round|pine|palm"} · '
    '{"t":"buildings","n","base","h":[a,b],"colors":[..],"lit":true?} · {"t":"houses","n","base","s","walls":[..],"roofs":[..]} · '
    '{"t":"window","x","y","w","h","sky"} · {"t":"shelves","x","y","w","rows","colors"} · {"t":"lanterns","y","n"} · {"t":"road","y"} · '
    '{"t":"rails","y"} · {"t":"bridge","y","color"} · {"t":"boats","n","y"} · {"t":"waterfall","x","w","top","bottom"} · '
    '{"t":"planet","x","y","r","color","ring"?,"land"?} · {"t":"stage","n"} · {"t":"frames","y","n"} · {"t":"rocks","n","base","color"} · '
    '{"t":"flowers","n","y":[a,b],"colors"} · tự do: {"t":"rect","x","y","w","h","r","fill"} | {"t":"ellipse","cx","cy","rx","ry","fill"} | '
    '{"t":"poly","p":[[x,y],...],"fill"}. 6–30 lớp, màu #hex, KHÔNG chữ, KHÔNG logo, KHÔNG người thật. Bối cảnh mới được lưu để video sau dùng lại.'
)


def lib_dir(cfg) -> Path:
    d = cfg.path("projects") / "_thu-vien-boi-canh"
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


def builtin() -> dict:
    try:
        return json.loads(BUILTIN_JSON.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def clean_layers(layers) -> list[dict] | None:
    if not isinstance(layers, list):
        return None
    out = []
    for L in layers[:60]:
        if not isinstance(L, dict) or L.get("t") not in LAYER_TYPES:
            continue
        ok = {}
        for k, v in L.items():
            if isinstance(v, (int, float)) and not isinstance(v, bool) and abs(v) <= 5000:
                ok[k] = v
            elif isinstance(v, bool) or (isinstance(v, str) and (k == "t" or re.fullmatch(r"#[0-9a-fA-F]{6}", v) or v in ("rise", "set", "none", "crescent", "round", "pine", "palm"))):
                ok[k] = v
            elif isinstance(v, list) and len(v) <= 60 and all(isinstance(x, (int, float, str, list)) for x in v):
                ok[k] = v
        out.append(ok)
    return out if len(out) >= 3 else None


def slug(s: str) -> str:
    import unicodedata

    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_")[:40]


def add_scene(cfg, key: str, vi: str, layers, project: str, skill: str) -> str | None:
    """Lưu bối cảnh Claude vẽ mới. Trả id s_<tên> (đã có → dùng lại)."""
    name = slug(key[2:] if key.startswith("s_") else key)
    if not name:
        return None
    sid = "s_" + name
    lib = load(cfg)
    items = lib.setdefault("items", {})
    if sid in items:
        if project not in items[sid].setdefault("from", []):
            items[sid]["from"].append(project)
            save(cfg, lib)
        return sid
    L = clean_layers(layers)
    if not L:
        return None
    items[sid] = {"id": sid, "vi": (vi or name.replace("_", " ")).strip(), "spec": {"layers": L}, "status": "kept",
                  "from": [project], "skill": skill, "added": int(time.time())}
    save(cfg, lib)
    return sid


def kept(cfg) -> dict[str, dict]:
    return {k: v for k, v in load(cfg).get("items", {}).items() if v.get("status", "kept") == "kept"}


def extend_settings(cfg) -> None:
    """Đưa bối cảnh trong thư viện vào danh sách hợp lệ (settings.SETTINGS) cho lần chạy này."""
    from . import settings

    for sid in kept(cfg):
        if sid not in settings.SETTINGS:
            settings.SETTINGS.append(sid)


def prompt_hint(cfg) -> str:
    """Mô tả bối cảnh cho lời nhắc Claude: tên=nghĩa (dựng sẵn + thư viện) + quy tắc vẽ mới."""
    from .settings import SETTING_HINT

    b = builtin()
    extra = ", ".join(f"{k}={v.get('vi', '')}" for k, v in b.items())
    lib = ", ".join(f"{k}={v.get('vi', '')}" for k, v in kept(cfg).items())
    return SETTING_HINT + (", " + extra if extra else "") + (", " + lib if lib else "") + "." + NEW_SCENE_RULE


def register_new_scenes(cfg, data: dict | None, project: str, skill: str) -> set[str]:
    out: set[str] = set()
    for k, v in list(((data or {}).get("new_scenes") or {}).items())[:6]:
        if isinstance(v, dict):
            sid = add_scene(cfg, str(k), str(v.get("vi") or ""), v.get("layers") or (v.get("spec") or {}).get("layers"), project, skill)
            if sid:
                out.add(sid)
    if out:
        extend_settings(cfg)
        print(f"• Thư Viện Bối Cảnh: {len(out)} bối cảnh mới vẽ cho video này ({', '.join(sorted(out))}) — đã lưu để dùng lại", flush=True)
    return out


def attach(cfg, props: dict) -> dict:
    """Nhúng công thức các bối cảnh thư viện (s_…) mà video dùng vào props.sceneLib (+ cover.sceneLib)."""
    used = set(re.findall(r'"(s_[a-z0-9_]+)"', json.dumps(props, ensure_ascii=False)))
    lib = {k: v["spec"] for k, v in kept(cfg).items() if k in used}
    props["sceneLib"] = lib or None
    if isinstance(props.get("cover"), dict):
        props["cover"]["sceneLib"] = lib or None
    return lib
