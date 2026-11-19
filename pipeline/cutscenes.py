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
            i0 = int((it["t0"] + dt) * sr)
            j = min(len(mix), i0 + len(a))
            if j > i0:
                mix[i0:j] += a[: j - i0]
