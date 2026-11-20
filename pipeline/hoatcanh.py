"""THƯ VIỆN HOẠT CẢNH (project/_thu-vien-hoat-canh/index.json): đoạn hoạt hình minh họa chen vào tin.

- 10 mẫu vẽ sẵn bằng code (pipeline/cutscenes.py CUTSCENES) luôn có, trạng thái "kept".
- Hoạt cảnh MỚI = CÔNG THỨC dữ liệu (vẽ bằng studio/src/news/CutsceneSpec.tsx): tạo từ mô tả ở trang Thư Viện Hoạt Cảnh
  (`create`, Claude viết công thức) hoặc Claude tạo trong lúc viết kịch bản tin (`new_cutscenes` trong script.json →
  `register_from_script`). Mới tạo = "pending" (xem thử → Giữ / Bỏ); chỉ "kept" được dùng cho video sau
  (hoạt cảnh tạo trong chính video đó vẫn dùng ngay cho video đó).
- Âm thanh của hoạt cảnh: chỉ mã "sfx:…" trong Thư Viện Âm Thanh (Kenney CC0).
"""
from __future__ import annotations

import json
import re
import time
import unicodedata
from pathlib import Path

LIB = "_thu-vien-hoat-canh"
FPS = 30
SPEC_RULE = """CÔNG THỨC HOẠT CẢNH (JSON) — khung dọc 1080x1920, 30 khung/giây, hoạt hình cắt giấy HÀI NHẸ, KHÔNG chữ, KHÔNG logo, KHÔNG người thật nhận diện được:
{{"vi": "mô tả ngắn tiếng Việt", "kw": ["từ khóa tiếng Việt để tự chọn hoạt cảnh này", "..."], "secs": 3.0,
 "scene": "<tên bối cảnh có sẵn hoặc null>", "bg": {{"top": "#hex", "bottom": "#hex", "ground": "#hex hoặc null", "groundY": 1300}},
 "actors": [{{"sticker": "<hình dán>", "size": 1.5, "keys": [{{"f": 0, "x": -200, "y": 1200, "s": 1, "r": 0, "o": 1}}, {{"f": 40, "x": 540}}], "ease": "io", "bob": 6}},
            {{"shapes": [{{"t": "rect", "x": -120, "y": -60, "w": 240, "h": 120, "r": 20, "fill": "#hex"}}, {{"t": "ellipse", "cx": 0, "cy": 0, "rx": 40, "ry": 40, "fill": "#hex"}},
                        {{"t": "poly", "p": [[0, -50], [40, 30], [-40, 30]], "fill": "#hex"}}], "keys": [...]}}],
 "fx": [{{"t": "boom|flash|shake|stars|smoke|sparkle|rain", "f": 40, "x": 540, "y": 1200, "s": 1, "len": 30, "amp": 26, "sticker": "money", "n": 16}}],
 "sfx": [{{"f": 40, "id": "sfx:…", "gain": 1}}]}}
- secs 2–5. Mỗi vật thể (actor) là MỘT hình dán vẽ sẵn ("sticker", kích thước gốc 200 px, "size" = hệ số) HOẶC tự ghép hình khối ("shapes",
  tọa độ quanh tâm 0,0, cỡ khoảng -200…200; tối đa 40 khối, ghép đủ chi tiết để nhận ra: thân, bánh xe, cửa sổ, nòng súng…).
- "keys": khung chính theo khung hình f (0 … secs*30): x, y (vị trí tâm trên khung 1080x1920; mặt đất ~1300), s (phóng), r (xoay độ), o (độ mờ 0–1);
  thuộc tính không ghi = giữ như khung trước. ease: io | lin | o3 | back. bob: nhún lên xuống (px). flip: true = lật ngang.
- Tối đa 12 actor, 20 fx, 10 sfx. Có MỘT cú "đỉnh" hài (va chạm/nổ/bất ngờ) khoảng giữa đoạn: fx boom/flash/shake + sfx cùng khung.
- bối cảnh có sẵn (scene): {scenes}
- hình dán (sticker): {stickers}
- hiệu ứng âm thanh (CHỈ dùng mã trong danh sách, CC0):
{sfx}"""
CREATE_PROMPT = """Bạn thiết kế HOẠT CẢNH minh họa ngắn cho video tin tức hoạt hình (WocaNews). Mô tả của người dùng:
“{desc}”
Viết ĐÚNG một file {path} (JSON UTF-8) theo công thức dưới đây, KHÔNG viết gì khác, không chạy lệnh shell.
{rule}"""


def _dir(cfg) -> Path:
    d = cfg.path("projects") / LIB
    d.mkdir(parents=True, exist_ok=True)
    return d


def load(cfg) -> dict:
    f = _dir(cfg) / "index.json"
    try:
        d = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    except ValueError:
        d = {}
    d.setdefault("items", {})
    return d


def _save(cfg, d: dict) -> None:
    (_dir(cfg) / "index.json").write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding="utf-8")


def slug(s: str) -> str:
    s = unicodedata.normalize("NFD", (s or "").replace("đ", "d").replace("Đ", "D")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")[:40] or "hoat_canh"


def rule(cfg, compact: bool = False) -> str:
    """compact (dùng trong prompt viết kịch bản): không lặp danh sách bối cảnh/hình dán đã có ở trên prompt, chỉ 15 âm thanh gợi ý."""
    from .amthanh import sfx_hint
    from .boicanh import prompt_hint
    from .overlay import sticker_prompt

    if compact:
        return SPEC_RULE.format(scenes="(như danh sách bối cảnh ở trên)", stickers="(như danh sách hình dán ở trên)", sfx=sfx_hint(cfg, 15))
    scenes = re.sub(r"\s*Không có bối cảnh nào hợp.*$", "", prompt_hint(cfg), flags=re.S)[:1500]
    return SPEC_RULE.format(scenes=scenes, stickers=sticker_prompt(cfg), sfx=sfx_hint(cfg, 50))


def validate(cfg, spec: dict) -> tuple[dict, list[str]]:
    """Chuẩn hóa công thức; trả (công thức, cảnh báo). Lỗi nặng → ValueError."""
    from .amthanh import path_of
    from .overlay import sticker_names
    from .settings import SETTINGS

    if not isinstance(spec, dict):
        raise ValueError("Công thức không phải JSON object.")
    warn = []
    out = {"vi": str(spec.get("vi") or "")[:120], "kw": [str(x)[:40] for x in (spec.get("kw") or [])][:12]}
    out["secs"] = round(min(5.0, max(2.0, float(spec.get("secs") or 3))), 2)
    n = int(out["secs"] * FPS)
    sc = spec.get("scene")
    try:
        from .boicanh import extend_settings

        extend_settings(cfg)
    except Exception:  # noqa: BLE001
        pass
    out["scene"] = sc if isinstance(sc, str) and sc in SETTINGS else None
    if sc and not out["scene"]:
        warn.append(f"Bối cảnh “{sc}” không có — dùng nền màu.")
    bg = spec.get("bg") or {}
    hexc = lambda c, d: c if isinstance(c, str) and re.fullmatch(r"#[0-9a-fA-F]{3,8}", c) else d  # noqa: E731
    out["bg"] = {"top": hexc(bg.get("top"), "#8FC3E8"), "bottom": hexc(bg.get("bottom"), "#D6ECF7"),
                 "ground": hexc(bg.get("ground"), None), "groundY": int(min(1800, max(800, float(bg.get("groundY") or 1300))))}
    ok_st = set(sticker_names(cfg))
    actors = []
    for a in (spec.get("actors") or [])[:12]:
        if not isinstance(a, dict):
            continue
        keys = [k for k in (a.get("keys") or []) if isinstance(k, dict) and isinstance(k.get("f"), (int, float))]
        if not keys:
            continue
        keys = [{kk: (round(float(v), 2) if kk != "f" else int(min(n, max(0, v)))) for kk, v in k.items() if kk in ("f", "x", "y", "s", "r", "o") and isinstance(v, (int, float))} for k in keys]
        item = {"keys": keys, "ease": a.get("ease") if a.get("ease") in ("io", "lin", "o3", "i2", "back") else "io",
                "size": round(min(6, max(0.1, float(a.get("size") or 1))), 2), "bob": round(min(40, max(0, float(a.get("bob") or 0))), 1), "flip": bool(a.get("flip"))}
        if a.get("sticker"):
            if a["sticker"] not in ok_st:
                warn.append(f"Hình dán “{a['sticker']}” không có — bỏ.")
                continue
            item["sticker"] = a["sticker"]
        else:
            shapes = []
            for s in (a.get("shapes") or [])[:40]:
                if isinstance(s, dict) and s.get("t") in ("rect", "ellipse", "poly") and hexc(s.get("fill"), None):
                    shapes.append({k: v for k, v in s.items() if k in ("t", "x", "y", "w", "h", "r", "cx", "cy", "rx", "ry", "p", "fill")})
            if not shapes:
                continue
            item["shapes"] = shapes
        actors.append(item)
    if not actors:
        raise ValueError("Công thức không có vật thể nào vẽ được.")
    out["actors"] = actors
    out["fx"] = [{k: v for k, v in fx.items() if k in ("t", "f", "x", "y", "s", "len", "amp", "sticker", "n")}
                 for fx in (spec.get("fx") or [])[:20]
                 if isinstance(fx, dict) and fx.get("t") in ("boom", "flash", "shake", "stars", "smoke", "sparkle", "rain") and isinstance(fx.get("f"), (int, float))]
    for fx in out["fx"]:
        if fx.get("t") == "rain" and fx.get("sticker") not in ok_st:
            fx["sticker"] = "money"
    sfx = []
    for e in (spec.get("sfx") or [])[:10]:
        if isinstance(e, dict) and str(e.get("id", "")).startswith("sfx:") and path_of(cfg, e["id"]) and isinstance(e.get("f"), (int, float)):
            sfx.append({"f": int(min(n, max(0, e["f"]))), "id": e["id"], "gain": round(min(1.5, max(0.1, float(e.get("gain") or 1))), 2)})
        elif isinstance(e, dict):
            warn.append(f"Âm thanh “{e.get('id')}” không có trong thư viện CC0 — bỏ.")
    out["sfx"] = sfx
    return out, warn


def _builtins() -> dict:
    from .cutscenes import CUTSCENES

    return {k: {"id": k, "vi": v["vi"], "secs": v["secs"], "kw": list(v["kw"]), "builtin": True, "status": "kept", "source": "vẽ sẵn",
                "sfx": [{"f": int(round(t * FPS)), "id": "sfx:" + rel, "gain": g} for t, rel, g in v["sfx"]]}
            for k, v in CUTSCENES.items()}


def items(cfg) -> list[dict]:
    d = load(cfg)["items"]
    out = list(_builtins().values()) + sorted(d.values(), key=lambda x: (-(x.get("created") or 0)))
    return out


def create(cfg, desc: str) -> dict:
    """Claude viết công thức hoạt cảnh từ mô tả → lưu "pending" để xem thử."""
    from .overlay import claude_json

    desc = (desc or "").strip()
    if len(desc) < 4:
        raise SystemExit("Mô tả hoạt cảnh quá ngắn.")
    d = _dir(cfg)
    iid = "c_" + slug(desc)[:30]
    k, base = 2, iid
    while iid in load(cfg)["items"]:
        iid, k = f"{base}_{k}", k + 1
    out = d / f"{iid}.json"
    out.unlink(missing_ok=True)
    spec = claude_json(CREATE_PROMPT.format(desc=desc[:600], path=out.as_posix(), rule=rule(cfg)), out, "vẽ hoạt cảnh", timeout=600, tools=("Read", "Write"))
    if spec is None:
        raise SystemExit("Tạo hoạt cảnh cần Claude Code (lệnh claude).")
    spec, warn = validate(cfg, spec)
    lib = load(cfg)
    lib["items"][iid] = {"id": iid, "vi": spec["vi"] or desc[:80], "desc": desc, "secs": spec["secs"], "kw": spec["kw"], "spec": spec,
                         "status": "pending", "source": "tạo từ mô tả", "created": time.time(), "warn": warn}
    _save(cfg, lib)
    out.unlink(missing_ok=True)
    print(f"✓ Hoạt cảnh {iid}: {spec['vi']} ({spec['secs']} s, {len(spec['actors'])} vật thể, {len(spec['sfx'])} âm thanh)")
    for w in warn:
        print(f"  ⚠ {w}")
    return lib["items"][iid]


def register_from_script(cfg, sc: dict, project: str) -> list[str]:
    """Hoạt cảnh Claude tạo trong lúc viết kịch bản (script.json `new_cutscenes`) → thư viện "pending" (dùng ngay cho video đó)."""
    new = sc.get("new_cutscenes") or {}
    if not isinstance(new, dict):
        return []
    lib, done = load(cfg), []
    for k, v in list(new.items())[:3]:  # 1 cho đoạn minh họa + tối đa 2 cho hook mở đầu
        iid = "c_" + slug(str(k).removeprefix("c_"))
        try:
            spec, warn = validate(cfg, v)
        except (ValueError, TypeError) as e:
            print(f"  ! Hoạt cảnh mới “{k}” lỗi: {e}", flush=True)
            continue
        old = lib["items"].get(iid) or {}
        lib["items"][iid] = {**old, "id": iid, "vi": spec["vi"] or k, "secs": spec["secs"], "kw": spec["kw"], "spec": spec,
                             "status": old.get("status") or "pending", "source": f"tạo trong video {project}", "project": project,
                             "created": old.get("created") or time.time(), "warn": warn}
        done.append(iid)
        # trong kịch bản, câu dùng tên gốc → đổi sang mã thư viện
        for ln in sc.get("lines") or []:
            if ln.get("cutscene") == k:
                ln["cutscene"] = iid
        for sh in ((sc.get("intro") or {}).get("shots") or []) if isinstance(sc.get("intro"), dict) else []:
            if isinstance(sh, dict) and sh.get("cut") == k:
                sh["cut"] = iid
    if done:
        _save(cfg, lib)
        print(f"• Thư Viện Hoạt Cảnh: {len(done)} hoạt cảnh mới ({', '.join(done)}) — chờ duyệt ở trang Thư Viện Hoạt Cảnh", flush=True)
    return done


def set_status(cfg, iid: str, status: str) -> dict:
    lib = load(cfg)
    if iid not in lib["items"]:
        raise KeyError(iid)
    if status == "delete":
        lib["items"].pop(iid)
        _save(cfg, lib)
        return {"deleted": iid}
    if status not in ("kept", "dropped", "pending"):
        raise ValueError("Trạng thái không hợp lệ")
    lib["items"][iid]["status"] = status
    _save(cfg, lib)
    return lib["items"][iid]


def templates(cfg, project: str | None = None) -> dict:
    """Mẫu dùng được khi dựng: 10 mẫu vẽ sẵn + hoạt cảnh "kept" + hoạt cảnh tạo trong chính video này (kể cả pending)."""
    from .cutscenes import CUTSCENES

    out = {k: dict(v) for k, v in CUTSCENES.items()}
    for it in load(cfg)["items"].values():
        if it.get("status") == "kept" or (project and it.get("project") == project and it.get("status") != "dropped"):
            sp = it["spec"]
            out[it["id"]] = {"secs": sp["secs"], "vi": it.get("vi") or "", "kw": tuple(it.get("kw") or ()), "spec": sp,
                             "sfx": [(e["f"] / FPS, e["id"][4:], e.get("gain", 1)) for e in sp.get("sfx") or []]}
    return out


def kept_rule_lines(cfg) -> str:
    """Hoạt cảnh đã giữ trong thư viện → thêm vào danh sách mẫu cho Claude khi viết kịch bản."""
    return "\n".join(f"  · {it['id']}: {it.get('vi') or it.get('desc', '')}" for it in load(cfg)["items"].values() if it.get("status") == "kept")
