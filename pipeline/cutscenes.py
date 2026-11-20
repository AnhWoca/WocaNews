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
    "meteor_space": {"secs": 3.2, "vi": "nhìn từ vũ trụ: sao chổi ở xa, bụi sao băng lao vào khí quyển Trái Đất, bừng sáng cam rồi tắt, một quả cầu lửa lớn",
                     "kw": ("mưa sao băng", "sao băng", "thiên thạch", "sao chổi", "khí quyển", "meteor", "meteor shower", "comet", "fireball"),
                     "sfx": [(0.3, "sci-fi-sounds/Audio/spaceEngineLow_001.ogg", 0.5), (1.15, "sci-fi-sounds/Audio/forceField_001.ogg", 0.6),
                             (1.7, "sci-fi-sounds/Audio/lowFrequency_explosion_000.ogg", 0.45)]},
    "meteor_sky": {"secs": 3.2, "vi": "từ mặt đất: bầu trời đêm đầy sao, các vệt sao băng xẹt ra từ một chòm sao, người đứng trên đồi giơ tay chỉ",
                   "kw": ("mưa sao băng", "sao băng", "ngắm sao", "bầu trời đêm", "cực đại", "thiên văn", "meteor shower", "meteor", "stargazing"),
                   "sfx": [(0.4, "sci-fi-sounds/Audio/laserSmall_000.ogg", 0.35), (1.1, "sci-fi-sounds/Audio/laserSmall_002.ogg", 0.35),
                           (1.5, "sci-fi-sounds/Audio/forceField_002.ogg", 0.5), (1.9, "interface-sounds/Audio/confirmation_002.ogg", 0.5)]},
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
HOOK HOẠT HÌNH MỞ ĐẦU — BẮT BUỘC VỚI MỌI TIN (5–7 giây đầu video, TRƯỚC khi người dẫn đọc, để giữ người xem): mục gốc "intro" =
chuỗi 2–4 cảnh hoạt hình TÓM TẮT đúng nội dung/diễn biến của tin theo thứ tự, như một đoạn phim ngắn. Ví dụ:
  · xe chở ma túy bị đuổi → police_chase → crash_pole (tông cột đèn) → arrest_evidence (bị bắt kèm tang vật)
  · mưa sao băng → meteor_space (bụi sao chổi lao vào khí quyển Trái Đất) → meteor_sky (vệt sao băng xẹt qua trời đêm, người ngắm)
"intro": {{"shots": [{{"cut": "<mẫu hoặc hoạt cảnh mới>", "caption": "<chữ tóm tắt ≤ 6 từ, {lang_name}>"}}, ...]}}
- KHÔNG BAO GIỜ ghi "intro": null. Mọi tin đều có intro — kể cả tin số liệu, chính sách, khoa học, thời tiết: dựng cảnh minh họa đúng ngữ cảnh
  (nơi chốn, sự vật, hiện tượng, biểu đồ chuyển động…), không cần có "hành động".
- "cut" lấy từ danh sách mẫu đoạn hoạt hình bên trên; KHÔNG có mẫu đúng ngữ cảnh → BẮT BUỘC tạo mới trong "new_cutscenes" (cho intro được
  tạo tối đa 2, mỗi cảnh 2–3 giây, có MỘT cú đỉnh) rồi ghi tên đó ở "cut". Không dùng mẫu sai ngữ cảnh cho có (vd tin khoa học mà dùng đấu súng).
- Tin có người chết/bị thương nặng, nạn nhân trẻ em, thiên tai thảm khốc: VẪN làm intro nhưng nghiêm túc, không hài, không vẽ nạn nhân/bạo lực
  — chỉ cảnh nơi xảy ra, lực lượng cứu hộ, đồ vật biểu tượng.
- "caption": chữ to trên cảnh, kiểu tít phim (vd "Bụi sao chổi lao vào khí quyển", "Đêm cực đại Sư Tử"); đúng sự thật đã kiểm chứng,
  không số liệu chưa có trong claims, không tên người thật, không chữ "{brand}".
- Câu hook đọc ngay sau đoạn này — không lặp y nguyên caption."""


def intro_rule(cfg, lang_name: str = "tiếng Việt") -> str:
    brand = getattr(cfg, "brand", "Woca") if cfg is not None else "Woca"
    return INTRO_RULE.format(lang_name=lang_name, brand=brand)


def _clean_caption(t, brand: str) -> str:
    t = re.sub(r"\s+", " ", str(t or "")).strip().strip('"“”')
    if brand and brand.lower() in t.lower().replace(" ", ""):
        return ""
    words = t.split()
    return " ".join(words[:8])


def _scene_shot(scene: str, stickers: list[str], k: int, secs: float = 2.6) -> dict:
    """Cảnh hook DỰNG TỪ BỐI CẢNH của tin (không cần Claude): bối cảnh vẽ sẵn + 1–2 hình dán đúng ý câu trượt vào, lấp lánh ở đỉnh."""
    n = int(secs * 30)
    side = -1 if k % 2 else 1
    actors = []
    for j, st in enumerate(stickers[:2]):
        x1 = 540 + (j * 2 - (len(stickers[:2]) - 1)) * 210
        actors.append({"sticker": st, "size": 2.2 if len(stickers) == 1 else 1.7, "ease": "back", "bob": 8, "flip": False,
                       "keys": [{"f": 0, "x": x1 - side * 700, "y": 1180, "s": 0.6, "r": side * -20, "o": 0},
                                {"f": 12 + j * 6, "x": x1, "y": 1180, "s": 1, "r": 0, "o": 1},
                                {"f": n, "x": x1 + side * 30, "y": 1160, "s": 1.08, "r": side * 4, "o": 1}]})
    return {"vi": "cảnh mở đầu dựng từ bối cảnh của tin", "secs": secs, "scene": scene, "bg": None, "actors": actors,
            "fx": [{"t": "sparkle", "f": 16, "x": 540, "y": 1000, "s": 1.2, "len": n - 16, "n": 10}],
            "sfx": []}


def _fallback_shots(lines: list[dict], tpls: dict, brand: str, need: int) -> list[dict]:
    """Thiếu cảnh → dựng từ bối cảnh + hình dán của các câu đầu (mỗi câu một bối cảnh khác nhau). Thêm vào `tpls` (khóa auto_intro_<i>)."""
    from .settings import SETTINGS, guess_theme

    try:
        from .boicanh import extend_settings
        from .config import load_config

        extend_settings(load_config())
    except Exception:  # noqa: BLE001
        pass
    out, used = [], set()
    for ln in lines:
        if len(out) >= need:
            break
        bg = ln.get("bg") if isinstance(ln.get("bg"), dict) else {}
        scene = bg.get("scene") if bg.get("scene") in SETTINGS else guess_theme(ln.get("text", ""), default="")
        if not scene or scene in used or scene == "news_studio":
            continue
        used.add(scene)
        sts = [v for v in (ln.get("visual") or []) if isinstance(v, str)][:2] or [((ln.get("card") or {}).get("sticker") or "sparkle")]
        name = f"auto_intro_{len(out) + 1}"
        spec = _scene_shot(scene, sts, len(out))
        tpls[name] = {"secs": spec["secs"], "vi": spec["vi"], "kw": (), "spec": spec, "sfx": []}
        out.append({"tpl": name, "caption": _clean_caption((ln.get("card") or {}).get("heading"), brand)})
    return out


def plan_intro(sc: dict, lines: list[dict], tpls: dict, I: dict | None = None, topic: str = "", brand: str = "Woca") -> list[dict]:
    """Chuỗi cảnh hook mở đầu — BẮT BUỘC mọi video: [{tpl, secs (thời lượng trên video), rate (tốc độ phát mẫu), caption}].
    1) Claude ghi `intro.shots` → dùng các cảnh hợp lệ. 2) Thiếu/`null`/kịch bản cũ → tự ghép mẫu đúng CHỦ ĐỀ theo thứ tự kể chuyện
    (tin có người chết: bỏ mẫu hành động). 3) Vẫn < 2 cảnh → dựng thêm cảnh từ bối cảnh + hình dán của các câu đầu (`_fallback_shots`)."""
    I = I or {}
    if not I.get("enabled", True):
        return []
    lo, hi = float(I.get("min_secs", 5)), float(I.get("max_secs", 7))
    shots = []
    it = sc.get("intro")
    for s_ in ((it or {}).get("shots") or [])[:4] if isinstance(it, dict) else []:
        if isinstance(s_, dict) and s_.get("cut") in tpls:
            shots.append({"tpl": s_["cut"], "caption": _clean_caption(s_.get("caption"), brand)})
    sad = any(_SAD.search(ln.get("text", "")) for ln in lines[:4])
    if len(shots) < 2 and not sad:
        whole = " ".join(ln.get("text", "") for ln in lines)
        head = (topic or "") + " " + " ".join(ln.get("text", "") for ln in lines if ln.get("part") == "hook")
        low = whole.lower()
        found = []
        for k, v in tpls.items():
            kws = v.get("kw") or ()
            if k in {x["tpl"] for x in shots} or not kws or not (_hits(head, kws) >= 1 or _hits(whole, kws) >= 2):
                continue
            pos = min((low.find(w.lower()) for w in kws if low.find(w.lower()) >= 0), default=10**9)
            found.append((pos, k))
        # thứ tự KỂ CHUYỆN thường gặp (đuổi → va chạm → bắt → xử; vũ trụ → mặt đất), mẫu khác theo vị trí xuất hiện trong bài
        order = ["police_chase", "gunfight", "missile_strike", "car_crash", "crash_pole", "fire_truck", "arrest_evidence", "gavel_slam",
                 "meteor_space", "meteor_sky", "stock_crash", "stock_rise", "gold_shine", "money_rain"]
        found.sort(key=lambda pk: (order.index(pk[1]) if pk[1] in order else 50, pk[0]))
        used_caps = {x["caption"] for x in shots}

        def cap(k: str) -> str:  # chữ tóm tắt = tiêu đề thẻ của câu đầu tiên nói tới mẫu đó (không trùng chữ cảnh trước)
            for x in lines:
                c = _clean_caption((x.get("card") or {}).get("heading"), brand)
                if c and c not in used_caps and _hits(x.get("text", ""), tpls[k].get("kw") or ()):
                    used_caps.add(c)
                    return c
            return ""

        shots += [{"tpl": k, "caption": cap(k)} for _p, k in found[: 3 - len(shots)]]
    if len(shots) < 2:
        shots += _fallback_shots(lines, tpls, brand, 2 - len(shots) if shots else 3)
    if not shots:
        return []
    raw = sum(float(tpls[s_["tpl"]]["secs"]) for s_ in shots)
    total = min(hi, max(lo, raw))
    rate = raw / total  # > 1 = phát nhanh hơn (dồn cho vừa 7 giây), < 1 = chậm lại
    rate = min(1.7, max(0.75, rate))
    for s_ in shots:
        s_["secs"] = round(float(tpls[s_["tpl"]]["secs"]) / rate, 2)
        s_["rate"] = round(rate, 3)
    return shots


# khung "đỉnh" (lúc hành động rõ nhất) của mẫu vẽ sẵn — dùng làm ẢNH VẼ cho ảnh bìa/hook khi tin không có ảnh thật
PEAK = {"missile_strike": 44, "gunfight": 58, "car_crash": 40, "police_chase": 70, "money_rain": 50, "stock_crash": 52,
        "stock_rise": 62, "gold_shine": 62, "fire_truck": 48, "gavel_slam": 38, "crash_pole": 38, "arrest_evidence": 58,
        "meteor_space": 62, "meteor_sky": 56}  # sau lúc lóe sáng


def peak_frame(tpl: str, tpls: dict | None = None) -> int:
    if tpl in PEAK:
        return PEAK[tpl]
    secs = float(((tpls or CUTSCENES).get(tpl) or {}).get("secs", 3))
    return int(secs * 30 * 0.5)
