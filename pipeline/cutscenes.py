"""Đoạn HOẠT HÌNH MINH HỌA chen vào tin (vẽ bằng code, hài nhẹ): tên lửa bắn nổ xe tăng, đấu súng, xe va chạm, CSGT đuổi xe,
mưa tiền, chứng khoán lao dốc/tăng vọt, vàng lấp lánh, xe cứu hỏa, búa tòa…

- Claude ghi `"cutscene": "<mẫu>"` ở 1–3 câu nổi bật (luật CUTSCENE_RULE); kịch bản cũ chưa có → `pick` tự chọn theo từ khóa.
- Bước dựng: sau câu đó giọng đọc DỪNG đúng độ dài đoạn hoạt hình (nhịp chậm lại), hiệu ứng âm thanh Kenney (CC0) theo mốc.
- Composition (BanTin + VoiceStory) vẽ `CutsceneLayer` (studio/src/news/Cutscenes.tsx) phủ toàn khung, nhãn nhỏ "Minh họa".
"""
from __future__ import annotations

import re
from pathlib import Path

import numpy as np

# mẫu → (giây, mô tả cho Claude, từ khóa tự chọn, [(mốc giây, file sfx trong assets/sfx-kenney, độ lớn)])
CUTSCENES: dict[str, dict] = {
    "missile_strike": {"secs": 3.4, "vi": "tên lửa bay tới bắn nổ tung xe tăng (xe tăng giơ cờ trắng, hài)",
                       "kw": ("tên lửa", "không kích", "pháo kích", "xe tăng", "tấn công", "oanh tạc", "missile", "airstrike", "tank"),
                       "sfx": [(0.2, "sci-fi-sounds/Audio/spaceEngineLow_001.ogg", 0.8), (1.25, "sci-fi-sounds/Audio/lowFrequency_explosion_000.ogg", 1.0),
                               (1.3, "sci-fi-sounds/Audio/explosionCrunch_002.ogg", 0.9)]},
    "gunfight": {"secs": 3.2, "vi": "hai bên nấp sau bao cát bắn nhau chíu chíu, mũ sắt bị bắn bay (hài)",
                 "kw": ("xung đột", "giao tranh", "đấu súng", "nổ súng", "chiến sự", "chiến tranh", "quân đội", "binh sĩ", "war", "clash", "troops"),
                 "sfx": [(0.35, "sci-fi-sounds/Audio/laserSmall_000.ogg", 0.7), (0.7, "sci-fi-sounds/Audio/laserSmall_002.ogg", 0.7),
                         (1.05, "sci-fi-sounds/Audio/laserSmall_001.ogg", 0.7), (1.5, "sci-fi-sounds/Audio/laserSmall_003.ogg", 0.7),
                         (1.9, "impact-sounds/Audio/impactMetal_light_002.ogg", 1.0), (2.3, "sci-fi-sounds/Audio/laserSmall_004.ogg", 0.6)]},
    "car_crash": {"secs": 3.0, "vi": "hai ô tô lao vào nhau, bật lại, sao quay trên đầu, ốp bánh lăn đi",
                  "kw": ("tai nạn", "va chạm", "đâm vào", "tông", "lật xe", "crash", "collision"),
                  "sfx": [(0.3, "sci-fi-sounds/Audio/engineCircular_001.ogg", 0.6), (1.2, "impact-sounds/Audio/impactMetal_heavy_001.ogg", 1.0),
                          (1.25, "impact-sounds/Audio/impactPlate_heavy_002.ogg", 0.8)]},
    "police_chase": {"secs": 3.2, "vi": "xe CSGT/cảnh sát bật đèn đuổi theo chiếc xe vi phạm rồi chặn lại",
                     "kw": ("truy đuổi", "csgt", "cảnh sát giao thông", "vi phạm giao thông", "chặn xe", "bắt giữ", "police", "chase", "arrest"),
                     "sfx": [(0.2, "sci-fi-sounds/Audio/engineCircular_003.ogg", 0.6), (1.0, "sci-fi-sounds/Audio/forceField_001.ogg", 0.5),
                             (2.3, "impact-sounds/Audio/impactSoft_heavy_001.ogg", 0.8)]},
    "money_rain": {"secs": 3.0, "vi": "tiền giấy bay rào rào, đồng xu rơi chất đống",
                   "kw": ("tỷ đồng", "triệu đồng", "nghìn tỷ", "tiền", "lương", "thưởng", "trợ cấp", "money", "cash", "bonus"),
                   "sfx": [(0.3, "rpg-audio/Audio/handleCoins.ogg", 0.9), (1.2, "rpg-audio/Audio/handleCoins2.ogg", 0.9),
                           (2.0, "casino-audio/Audio/chips-stack-3.ogg", 0.8)]},
    "stock_crash": {"secs": 3.0, "vi": "đường giá đỏ lao dốc thủng sàn, bụi bay, giọt mồ hôi (hài)",
                    "kw": ("lao dốc", "giảm sâu", "bán tháo", "sập", "rơi mạnh", "mất điểm", "crash", "plunge", "sell-off"),
                    "sfx": [(0.2, "interface-sounds/Audio/minimize_002.ogg", 0.8), (1.5, "impact-sounds/Audio/impactPlank_medium_001.ogg", 1.0)]},
    "stock_rise": {"secs": 3.0, "vi": "đường giá xanh leo dốc, tên lửa ở đầu phóng vút lên",
                   "kw": ("tăng vọt", "tăng mạnh", "lập đỉnh", "kỷ lục", "bứt phá", "surge", "soar", "record high"),
                   "sfx": [(0.3, "interface-sounds/Audio/maximize_006.ogg", 0.8), (1.6, "sci-fi-sounds/Audio/spaceEngineLarge_002.ogg", 0.7)]},
    "gold_shine": {"secs": 3.0, "vi": "thỏi vàng rơi chồng lên nhau lấp lánh, tia sáng xoay",
                   "kw": ("giá vàng", "vàng miếng", "vàng nhẫn", "sjc", "gold"),
                   "sfx": [(0.4, "casino-audio/Audio/chip-lay-1.ogg", 1.0), (0.9, "casino-audio/Audio/chip-lay-2.ogg", 1.0),
                           (1.4, "casino-audio/Audio/chip-lay-3.ogg", 1.0), (1.9, "interface-sounds/Audio/confirmation_002.ogg", 0.8)]},
    "fire_truck": {"secs": 3.4, "vi": "nhà bốc cháy, xe cứu hỏa chạy tới phun nước, lửa tắt bốc hơi",
                   "kw": ("cháy", "hỏa hoạn", "lính cứu hỏa", "chữa cháy", "fire", "blaze", "firefighters"),
                   "sfx": [(0.2, "sci-fi-sounds/Audio/engineCircular_002.ogg", 0.6), (1.2, "sci-fi-sounds/Audio/slime_000.ogg", 0.8),
                           (2.2, "sci-fi-sounds/Audio/forceField_002.ogg", 0.5)]},
    "gavel_slam": {"secs": 2.8, "vi": "búa tòa giơ lên đập mạnh, sóng chấn động, giấy tờ bay",
                   "kw": ("xử phạt", "mức phạt", "bị phạt", "tuyên án", "phiên tòa", "khởi tố", "lập biên bản", "fined", "sentenced", "court"),
                   "sfx": [(1.05, "impact-sounds/Audio/impactWood_heavy_002.ogg", 1.0), (1.1, "impact-sounds/Audio/impactBell_heavy_001.ogg", 0.5)]},
    "crash_pole": {"secs": 2.8, "vi": "chiếc xe lao nhanh tông thẳng vào cột đèn, cột cong gập, khói bốc, sao quay (hài)",
                   "kw": ("tông vào cột", "đâm vào cột", "cột điện", "cột đèn", "tông cột", "đâm cột", "lamp post", "utility pole", "light pole"),
                   "sfx": [(0.15, "sci-fi-sounds/Audio/engineCircular_001.ogg", 0.6), (1.05, "impact-sounds/Audio/impactMetal_heavy_001.ogg", 1.0),
                           (1.1, "impact-sounds/Audio/impactBell_heavy_001.ogg", 0.6)]},
    "arrest_evidence": {"secs": 3.2, "vi": "cảnh sát còng tay nghi phạm bên chiếc xe, bày tang vật (gói hàng, túi tiền) lên bàn, đèn chụp ảnh lóe",
                        "kw": ("bắt giữ", "bị bắt", "tạm giữ", "tang vật", "vật chứng", "thu giữ", "còng tay", "bắt quả tang", "ma túy",
                               "arrested", "seized", "evidence", "detained", "drugs"),
                        "sfx": [(0.5, "rpg-audio/Audio/metalLatch.ogg", 1.0), (0.75, "rpg-audio/Audio/metalClick.ogg", 1.0),
                                (1.6, "interface-sounds/Audio/drop_002.ogg", 0.9), (2.2, "interface-sounds/Audio/switch_002.ogg", 0.9),
                                (2.5, "interface-sounds/Audio/switch_002.ogg", 0.9)]},
}
NAMES = list(CUTSCENES)
CUTSCENE_RULE = """
ĐOẠN HOẠT HÌNH MINH HỌA (video hoạt hình hài nhẹ): ở 1–3 câu NỔI BẬT nhất (hành động/biến cố chính của tin) ghi thêm "cutscene": "<mẫu>"
— sau câu đó giọng đọc tạm dừng ~3 giây để chiếu đoạn hoạt hình vẽ bằng code. Mẫu (chỉ dùng khi ĐÚNG nội dung câu):
{items}
Chỉ dùng khi hành động đó là DIỄN BIẾN CHÍNH của tin (vd tin ngoại giao chỉ nhắc qua "chiến sự" → KHÔNG dùng đấu súng).
KHÔNG dùng cho câu/tin có người chết hoặc bị thương nặng là thường dân, trẻ em, nạn nhân thiên tai. Không đặt ở câu hook và câu cuối.
Không có câu nào phù hợp → ghi "cutscene": null ở câu hook (để hệ thống biết đã cân nhắc)."""


def rule(cfg=None) -> str:
    """Luật cho Claude khi viết kịch bản: mẫu vẽ sẵn + hoạt cảnh đã giữ trong Thư Viện Hoạt Cảnh + cách tạo MỚI (tối đa 1)."""
    items = "\n".join(f"  · {k}: {v['vi']}" for k, v in CUTSCENES.items())
    extra = ""
    if cfg is not None:
        from . import hoatcanh

        kept = hoatcanh.kept_rule_lines(cfg)
        items += ("\n" + kept) if kept else ""
        extra = ("\nKhông mẫu nào hợp mà câu rất nổi bật → được tạo MỚI tối đa 1 hoạt cảnh: mục gốc \"new_cutscenes\": "
                 "{\"<tên_tiếng_anh_ngắn>\": CÔNG THỨC} rồi ghi \"cutscene\": \"<tên đó>\" ở câu đó (được lưu vào Thư Viện Hoạt Cảnh).\n"
                 + hoatcanh.rule(cfg, compact=True))
    return CUTSCENE_RULE.format(items=items) + extra


_SAD = re.compile(r"(tử vong|thiệt mạng|người chết|thi thể|tử nạn|thương vong|died|killed|dead|death)", re.I)


def _hits(text: str, kws) -> int:
    low = f" {(text or '').lower()} "
    return sum(len(re.findall(r"(?<![a-zà-ỹ])" + re.escape(w) + r"(?![a-zà-ỹ])", low)) for w in kws)


def pick(lines: list[dict], max_n: int = 2, topic: str = "", tpls: dict | None = None) -> dict[int, str]:
    """{chỉ số câu: mẫu}. Claude ghi line.cutscene → dùng; không có câu nào ghi → tự chọn theo từ khóa (≤ max_n, cách nhau ≥ 3 câu).
    Bỏ câu hook/câu cuối và câu nói về người chết."""
    n = len(lines)
    ok = lambda i: 0 < i < n - 1 and lines[i].get("part") not in ("hook",) and not _SAD.search(lines[i].get("text", ""))  # noqa: E731
    T = tpls or CUTSCENES
    chosen = {i: ln["cutscene"] for i, ln in enumerate(lines) if ln.get("cutscene") in T and ok(i)}
    if any("cutscene" in ln for ln in lines):  # Claude đã quyết (kể cả quyết không dùng)
        return dict(list(chosen.items())[:3])
    if any(_SAD.search(ln.get("text", "")) for ln in lines[:4]):
        return {}  # tin có người chết ngay từ đầu → không chèn hoạt hình hài
    # tự chọn chỉ khi mẫu đó là CHỦ ĐỀ của tin: từ khóa có ở chủ đề/tiêu đề/câu hook, hoặc lặp ≥ 4 lần cả bài
    whole = " ".join(ln.get("text", "") for ln in lines)
    head = (topic or "") + " " + " ".join(ln.get("text", "") for ln in lines if ln.get("part") == "hook")
    themed = {k for k, v in T.items() if v.get("kw") and (_hits(head, v["kw"]) >= 1 or _hits(whole, v["kw"]) >= 4)}
    scored = []
    for i, ln in enumerate(lines):
        if not ok(i):
            continue
        for k in themed:
            hits = _hits(ln.get("text", ""), T[k]["kw"])
            if hits:
                scored.append((hits, -i, i, k))
    out, used_t = {}, set()
    for _h, _ni, i, k in sorted(scored, reverse=True):
        if len(out) >= max_n:
            break
        if k in used_t or any(abs(i - j) < 3 for j in out):
            continue
        out[i] = k
        used_t.add(k)
    return dict(sorted(out.items()))


def mix_sfx(cfg, mix: np.ndarray, items: list[dict], work: Path, sr: int, gain_db: float = -10.0, tpls: dict | None = None) -> None:
    """Hiệu ứng âm thanh của từng đoạn hoạt hình (items: {tpl, t0 giây})."""
    from . import media

    g = 10 ** (gain_db / 20)
    base = cfg.path("sfx_dir")
    cache: dict[str, np.ndarray] = {}
    for it in items:
        for dt, rel, gain in (tpls or CUTSCENES)[it["tpl"]]["sfx"]:
            src = base / rel
            if not src.is_file():
                continue
            if rel not in cache:
                cache[rel] = media.load_wav(media.extract_audio(src, work / f"cs_{Path(rel).stem}.wav", sr))
            a = cache[rel] * g * gain
            i0 = int((it["t0"] + dt / float(it.get("rate") or 1)) * sr)
            j = min(len(mix), i0 + len(a))
            if j > i0:
                mix[i0:j] += a[: j - i0]


# ------------------------------------------------------------------ HOOK HOẠT HÌNH MỞ ĐẦU (2026-11-20)
# 5–7 giây đầu: chuỗi 1–4 cảnh hoạt hình TÓM TẮT diễn biến chính của tin (vd xe chở ma túy bị đuổi → tông cột đèn → bị bắt kèm tang vật),
# KHÔNG lời đọc (chỉ nhạc + SFX + chữ tóm tắt ngắn) → rồi người dẫn mới bắt đầu đọc tin. Dùng chung mẫu/hoạt cảnh với đoạn minh họa.
INTRO_RULE = """
HOOK HOẠT HÌNH MỞ ĐẦU (5–7 giây đầu video, TRƯỚC khi người dẫn đọc): mục gốc "intro" = chuỗi 2–4 cảnh hoạt hình TÓM TẮT diễn biến chính
của tin theo đúng thứ tự xảy ra, như một đoạn phim ngắn — vd tin xe chở ma túy: police_chase (bị truy đuổi) → crash_pole (tông cột đèn)
→ arrest_evidence (bị bắt kèm tang vật).
"intro": {{"shots": [{{"cut": "<mẫu hoặc hoạt cảnh mới>", "caption": "<chữ tóm tắt ≤ 6 từ, {lang_name}>"}}, ...]}}
- "cut" lấy từ danh sách mẫu đoạn hoạt hình bên trên; thiếu cảnh quan trọng → tạo mới trong "new_cutscenes" (cho intro được tạo tối đa 2,
  mỗi cảnh 2–3 giây, có MỘT cú đỉnh) rồi ghi tên đó ở "cut". Tổng thời lượng các cảnh ~5–7 giây (hệ thống tự co giãn nhẹ).
- "caption": chữ to trên cảnh, kiểu tít phim (vd "Rượt đuổi xe chở hàng cấm", "Tông cột đèn", "Bắt gọn kèm tang vật"); đúng sự thật đã kiểm chứng,
  không số liệu chưa có trong claims, không tên người thật, không chữ "{brand}".
- Câu hook đọc ngay sau đoạn này — không lặp y nguyên caption.
- KHÔNG làm intro (ghi "intro": null) khi tin có người chết/bị thương nặng, nạn nhân là trẻ em, thiên tai thảm khốc, hoặc tin không có diễn biến
  hành động để kể bằng hình (vd chỉ là số liệu kinh tế khô) — trừ khi có mẫu hợp (vd stock_crash, gold_shine) thì 2 cảnh là đủ."""


def intro_rule(cfg, lang_name: str = "tiếng Việt") -> str:
    brand = getattr(cfg, "brand", "Woca") if cfg is not None else "Woca"
    return INTRO_RULE.format(lang_name=lang_name, brand=brand)


def _clean_caption(t, brand: str) -> str:
    t = re.sub(r"\s+", " ", str(t or "")).strip().strip('"“”')
    if brand and brand.lower() in t.lower().replace(" ", ""):
        return ""
    words = t.split()
    return " ".join(words[:8])


def plan_intro(sc: dict, lines: list[dict], tpls: dict, I: dict | None = None, topic: str = "", brand: str = "Woca") -> list[dict]:
    """Chuỗi cảnh hook mở đầu: [{tpl, secs (thời lượng trên video), rate (tốc độ phát mẫu), caption}].
    Claude ghi `intro.shots` → dùng; `intro: null` → không có; chưa ghi (kịch bản cũ) → tự ghép ≥ 2 mẫu đúng CHỦ ĐỀ theo thứ tự xuất hiện."""
    I = I or {}
    if not I.get("enabled", True):
        return []
    lo, hi = float(I.get("min_secs", 5)), float(I.get("max_secs", 7))
    shots = []
    if "intro" in sc:
        it = sc.get("intro")
        for s in ((it or {}).get("shots") or [])[:4] if isinstance(it, dict) else []:
            if isinstance(s, dict) and s.get("cut") in tpls:
                shots.append({"tpl": s["cut"], "caption": _clean_caption(s.get("caption"), brand)})
    elif I.get("auto", True):
        whole = " ".join(ln.get("text", "") for ln in lines)
        if any(_SAD.search(ln.get("text", "")) for ln in lines[:4]):
            return []
        head = (topic or "") + " " + " ".join(ln.get("text", "") for ln in lines if ln.get("part") == "hook")
        low = whole.lower()
        found = []
        for k, v in tpls.items():
            kws = v.get("kw") or ()
            if not kws or not (_hits(head, kws) >= 1 or _hits(whole, kws) >= 2):
                continue
            pos = min((low.find(w.lower()) for w in kws if low.find(w.lower()) >= 0), default=10**9)
            found.append((pos, k))
        # thứ tự KỂ CHUYỆN thường gặp (đuổi → va chạm → bắt → xử), mẫu khác theo vị trí xuất hiện trong bài
        order = ["police_chase", "gunfight", "missile_strike", "car_crash", "crash_pole", "fire_truck", "arrest_evidence", "gavel_slam",
                 "stock_crash", "stock_rise", "gold_shine", "money_rain"]
        found.sort(key=lambda pk: (order.index(pk[1]) if pk[1] in order else 50, pk[0]))
        shots = [{"tpl": k, "caption": ""} for _p, k in found[:3]]
        if len(shots) < 2:
            return []
    if not shots:
        return []
    raw = sum(float(tpls[s["tpl"]]["secs"]) for s in shots)
    total = min(hi, max(lo, raw))
    rate = raw / total  # > 1 = phát nhanh hơn (dồn cho vừa 7 giây), < 1 = chậm lại
    rate = min(1.7, max(0.75, rate))
    for s in shots:
        s["secs"] = round(float(tpls[s["tpl"]]["secs"]) / rate, 2)
        s["rate"] = round(rate, 3)
    return shots


# khung "đỉnh" (lúc hành động rõ nhất) của mẫu vẽ sẵn — dùng làm ẢNH VẼ cho ảnh bìa/hook khi tin không có ảnh thật
PEAK = {"missile_strike": 44, "gunfight": 58, "car_crash": 40, "police_chase": 70, "money_rain": 50, "stock_crash": 52,
        "stock_rise": 62, "gold_shine": 62, "fire_truck": 48, "gavel_slam": 38, "crash_pole": 38, "arrest_evidence": 58}


def peak_frame(tpl: str, tpls: dict | None = None) -> int:
    if tpl in PEAK:
        return PEAK[tpl]
    secs = float(((tpls or CUTSCENES).get(tpl) or {}).get("secs", 3))
    return int(secs * 30 * 0.5)
