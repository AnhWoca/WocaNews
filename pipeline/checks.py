"""Kiểm tra tự động: độ giống nguồn, chữ thương hiệu chỉ ở nam chính, vùng an toàn, âm lượng."""
from __future__ import annotations

import re
import unicodedata
from difflib import SequenceMatcher


def norm(s: str) -> str:
    s = unicodedata.normalize("NFC", s.lower())
    return re.sub(r"[^\w\s]", "", s).strip()


def similarity_report(script: dict, country: str, limit: float = 0.6) -> dict:
    orig = {l["id"]: l["text_orig"] for l in script["lines"]}
    new = script["countries"][country]["lines"]
    per = []
    for l in new:
        o = orig.get(l["id"])
        if o is None:
            continue
        r = SequenceMatcher(None, norm(o), norm(l["text"])).ratio()
        per.append({"id": l["id"], "ratio": round(r, 2), "flag": r >= limit})
    whole = SequenceMatcher(None, norm(" ".join(orig.values())), norm(" ".join(l["text"] for l in new))).ratio()
    return {"per_line": per, "overall": round(whole, 2), "limit": limit, "ok": whole < limit and not any(p["flag"] for p in per)}


def brand_report(props: dict, script_country: dict, brand: str) -> dict:
    """Chữ thương hiệu (Woca) chỉ được in trên áo nhân vật role 'lead' (component Character tự chặn mọi vai khác)."""
    problems = []
    leads = [k for k, v in props["cast"].items() if v["role"] == "lead"]
    if len(leads) > 1:
        problems.append(f"Có {len(leads)} nhân vật role=lead: {leads}")
    for k, v in props["cast"].items():
        if v["role"] == "lead" and v.get("gender") != "male":
            problems.append(f"Nhân vật lead '{k}' không phải nam")
    b = norm(brand).replace(" ", "")
    texts = [("hook", (props.get("hook") or {}).get("text", ""))] + [(l["id"], l["text"]) for l in props["lines"]]
    for where, t in texts:
        if b in norm(t).replace(" ", ""):
            problems.append(f"Chữ '{brand}' xuất hiện trong {where} — chỉ được nằm trên áo nam chính")
    return {"ok": not problems, "problems": problems, "lead": leads}


def safe_zone_report(props: dict, max_chars: int) -> dict:
    """Ước lượng khối phụ đề lớn nhất có nằm trong vùng an toàn không."""
    H, W = props["height"], props["width"]
    sz = props["safeZone"]
    size = props["subtitle"]["size"]
    max_rows = max((len(c["lines"]) for l in props["lines"] for c in l["cues"]), default=1)
    widest = max((len(r) for l in props["lines"] for c in l["cues"] for r in c["lines"]), default=0)
    box_h = max_rows * size * 1.18 + size * 0.64
    yc = props["subtitle"]["yCenter"] * H
    top, bottom = yc - box_h / 2, yc + box_h / 2
    avail_w = W * (1 - sz["left"] - sz["right"])
    est_w = widest * size * 0.6 + size
    problems = []
    if bottom > H * (1 - sz["bottom"]):
        problems.append("Phụ đề lấn vào 15% dưới cùng")
    if top < H * sz["top"]:
        problems.append("Phụ đề lấn mép trên")
    if est_w > avail_w:
        problems.append(f"Dòng dài nhất (~{widest} ký tự) có thể tràn sang cột nút bên phải")
    return {"ok": not problems, "problems": problems, "box": [round(top), round(bottom)], "est_width": round(est_w), "avail_width": round(avail_w)}


def loudness_report(measured: dict, target: float, tol: float = 1.0) -> dict:
    if not measured:
        return {"ok": False, "problems": ["Không đo được âm lượng"]}
    ok = abs(measured["lufs"] - target) <= tol and measured["true_peak"] <= -0.5
    return {"ok": ok, **measured, "target": target}
