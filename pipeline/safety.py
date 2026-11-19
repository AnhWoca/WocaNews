"""KIỂM TRA AN TOÀN KHI ĐĂNG (YouTube · Facebook · TikTok) cho video tin tức — tính từ dữ liệu dự án, KHÔNG gọi mạng/Claude.

Chấm từng nhóm rủi ro: bản quyền (ảnh đính kèm, ảnh có giấy phép, nhạc, hiệu ứng âm thanh, font, video tham khảo), hình ảnh
người thật & trẻ vị thành niên, thông tin chưa kiểm chứng, chủ đề nhạy cảm (quảng cáo bị hạn chế), hoạt hình bạo lực,
nội dung dùng lại, khai báo AI. Mỗi mục: mức ok / warn (cần chú ý) / high (rủi ro cao) + cách khắc phục + nền tảng bị ảnh hưởng.

Đây là KHUYẾN NGHỊ THẬN TRỌNG theo hướng chung của chính sách các nền tảng và luật bản quyền — không phải tư vấn pháp lý;
chính sách đổi thường xuyên, người đăng tự kiểm tra lại trước khi đăng.
"""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

LEVELS = {"ok": 0, "warn": 1, "high": 2}
LEVEL_VI = {"ok": "An toàn", "warn": "Cần chú ý", "high": "Rủi ro cao"}
PLATFORMS = {"youtube": "YouTube", "facebook": "Facebook", "tiktok": "TikTok"}
ALL = tuple(PLATFORMS)
# căn cứ quyền dùng ảnh đính kèm (chung với hồ sơ <ảnh>.rights.json của tab Nguồn Tin) → mức rủi ro
RIGHTS = {
    "cua-toi": ("Ảnh của tôi (tự chụp / sở hữu)", "ok"),
    "giay-phep-mo": ("Giấy phép mở (CC0, CC BY, phạm vi công cộng)", "ok"),
    "duoc-phep": ("Được tác giả / chủ ảnh cho phép", "ok"),
    "da-mua": ("Đã mua / được cấp phép", "ok"),
    "chinh-phu-my": ("Ảnh cơ quan chính phủ Mỹ (phạm vi công cộng)", "ok"),
    "phat-tay": ("Ảnh phát tay cho báo chí (handout)", "warn"),
    "chua-ro": ("Ảnh báo, mạng xã hội — chưa rõ quyền", "high"),
}


def basis(u: dict) -> str:
    """Căn cứ quyền của một ảnh đính kèm; thiếu/không hợp lệ → "chua-ro"."""
    r = u.get("rights")
    b = r.get("basis") if isinstance(r, dict) else r
    return b if b in RIGHTS else "chua-ro"


def is_unknown(u: dict) -> bool:
    return RIGHTS[basis(u)][1] == "high"
SENSITIVE = {
    "chiến tranh / xung đột": ("chiến tranh", "xung đột", "giao tranh", "tên lửa", "không kích", "quân đội", "war", "missile", "airstrike"),
    "chết người / tai nạn": ("tử vong", "thiệt mạng", "thi thể", "người chết", "tai nạn", "thương vong", "died", "killed", "death"),
    "tội phạm / bạo lực": ("giết", "đâm chết", "cướp", "hiếp", "bạo hành", "khủng bố", "ma túy", "murder", "terror", "drug"),
    "chính trị / bầu cử": ("bầu cử", "đảng", "tổng thống", "chính phủ", "quốc hội", "biểu tình", "election", "president", "protest"),
    "y tế / dịch bệnh": ("vắc xin", "vaccine", "dịch bệnh", "ung thư", "chữa khỏi", "thuốc", "covid", "cancer"),
    "tôn giáo": ("tôn giáo", "nhà thờ", "chùa chiền", "phật giáo", "công giáo", "hồi giáo", "tín ngưỡng", "religion"),
}
MINOR = re.compile(r"(trẻ em|trẻ nhỏ|cháu bé|bé trai|bé gái|học sinh|nam sinh|nữ sinh|vị thành niên|chưa đủ tuổi|child|minor|teen)", re.I)
VIOLENT_CUTS = {"missile_strike": "tên lửa bắn nổ xe tăng", "gunfight": "đấu súng", "car_crash": "xe va chạm"}


def _load(p: Path, default=None):
    try:
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default
    except Exception:  # noqa: BLE001
        return default


def _item(key, level, title, detail, fix="", platforms=ALL):
    return {"key": key, "level": level, "title": title, "detail": detail, "fix": fix, "platforms": list(platforms)}


def _birth_minor(text: str) -> bool:
    """'sinh năm 2008' → còn vị thành niên tại thời điểm hiện tại?"""
    y = dt.date.today().year
    return any(y - int(m) < 18 for m in re.findall(r"sinh năm (\d{4})", text or "") if 1900 < int(m) <= y)


def assess(cfg, name: str, lang: str | None = None) -> dict:
    from .config import project_dir

    pdir = project_dir(cfg, name)
    if not (pdir / "project.json").exists():
        raise FileNotFoundError(f"Không có dự án {name}")
    proj = _load(pdir / "project.json", {}) or {}
    lang = lang or proj.get("lang", "vi")
    sc = _load(pdir / "script.json", {}) or {}
    props = _load(pdir / "build" / lang / "props.json", {}) or {}
    main = (proj.get("pair") or {}).get("main")
    mproj = proj if not main or main == name else (_load(project_dir(cfg, main) / "project.json", {}) or {})
    lines = sc.get("lines") or []
    text = " ".join(str(ln.get("text") or "") for ln in lines) + " " + str(sc.get("topic") or "") + " " + str(sc.get("title") or "")
    low = text.lower()
    items = []

    # 1) ẢNH NGƯỜI DÙNG ĐÍNH KÈM
    ups = mproj.get("user_photos") or []
    skip_unknown = bool(mproj.get("skip_unknown_photos"))
    if ups:
        unk = [i + 1 for i, u in enumerate(ups) if is_unknown(u)]
        if unk and not skip_unknown:
            items.append(_item("photos_rights", "high", f"Ảnh đính kèm chưa rõ quyền ({len(unk)} ảnh: số {', '.join(map(str, unk))})",
                               "Ảnh báo / mạng xã hội thuộc bản quyền của người chụp hoặc hãng tin. Ghi nguồn KHÔNG thay cho xin phép — "
                               "chủ ảnh có thể khiếu nại: YouTube tính 1 gậy bản quyền mỗi khiếu nại hợp lệ (3 gậy = xóa kênh), Facebook/TikTok gỡ video, hạn chế trang.",
                               "Bật “Không dùng ảnh chưa rõ quyền” (thay bằng minh họa vẽ bằng code), hoặc chỉ dùng ảnh tự chụp / giấy phép mở / đã được cho phép."))
        elif unk and skip_unknown:
            items.append(_item("photos_rights", "ok", "Ảnh chưa rõ quyền: đã bỏ", f"{len(unk)} ảnh chưa rõ quyền không đưa vào video (dùng minh họa vẽ bằng code)."))
        else:
            no_credit = [i + 1 for i, u in enumerate(ups) if basis(u) != "cua-toi" and not u.get("credit")]
            handout = [i + 1 for i, u in enumerate(ups) if basis(u) == "phat-tay"]
            lvl = "warn" if (no_credit or handout) else "ok"
            fix = []
            if no_credit:
                fix.append("Ghi tên tác giả/nguồn ở ô “Nguồn ảnh” — giấy phép CC BY bắt buộc ghi.")
            if handout:
                fix.append("Ảnh phát tay chỉ dùng để đưa tin đúng sự kiện đó; không dùng cho quảng cáo/ảnh bìa câu view, ghi rõ nguồn phát.")
            items.append(_item("photos_rights", lvl, "Ảnh đính kèm: đã khai báo quyền" + (" — cần bổ sung" if lvl == "warn" else ""),
                               ", ".join(f"ảnh {i + 1}: {RIGHTS[basis(u)][0]}" for i, u in enumerate(ups)), " ".join(fix)))
    # ảnh có giấy phép (Commons/Openverse) đã chọn
    picked = [((ln.get("beat") or {}).get("data") or {}) for ln in lines if (ln.get("beat") or {}).get("tpl") == "photo"]
    stock = [d for d in picked if isinstance(d.get("pick"), int) and not d.get("user")]
    if stock and (cfg.raw.get("images") or {}).get("enabled", True):
        items.append(_item("stock", "ok", f"Ảnh giấy phép mở: {len(stock)} ảnh", "CC0 / phạm vi công cộng / CC BY, dòng ghi tác giả + giấy phép hiện trên hình và trong báo cáo."))

    # 2) NHẠC, HIỆU ỨNG, FONT, GIỌNG
    items.append(_item("audio", "ok", "Nhạc nền + hiệu ứng âm thanh: CC0",
                       "Nhạc FreePD (CC0) và hiệu ứng Kenney (CC0) — dùng tự do, kể cả kiếm tiền.",
                       "Nếu YouTube báo Content ID cho nhạc CC0 (bên thứ ba đăng ký nhầm) → khiếu nại lại, kèm link FreePD."))
    items.append(_item("ai", "ok", "Khai báo AI khi đăng (giọng đọc tổng hợp, kịch bản có AI hỗ trợ)",
                       "Giọng TTS offline không mô phỏng người thật; hình hoạt hình vẽ bằng code. Các nền tảng yêu cầu khai báo khi nội dung AI trông/nghe như thật.",
                       "Dán câu khai báo AI trong seo.txt vào mô tả; bật nhãn “Nội dung thay đổi/tổng hợp” (YouTube), “Nhãn AI” (TikTok), “Thông tin AI” (Facebook) nếu nền tảng hỏi.",
                       ALL))

    # 3) THÔNG TIN — kiểm chứng
    cert = {c.get("id"): c.get("certainty") for c in sc.get("claims") or []}
    used_unv = sorted({c for ln in lines for c in ln.get("claims") or [] if cert.get(c) == "unverified" and ln.get("part") != "unclear"})
    used_likely = sorted({c for ln in lines for c in ln.get("claims") or [] if cert.get(c) == "likely"})
    fact_flags = [f for f in proj.get("flags") or [] if f.startswith(("Kiểm số liệu", "Kiểm tên"))]
    if used_unv:
        items.append(_item("facts", "high", f"Câu dựa trên thông tin CHƯA kiểm chứng ({', '.join(used_unv)})",
                           "Nói thông tin chưa xác nhận như sự thật có thể bị báo cáo “thông tin sai lệch” — YouTube/Facebook/TikTok gỡ hoặc giảm phân phối.",
                           "Ở bước Nguồn & Kịch Bản: bỏ câu đó hoặc chuyển vào phần “Chưa rõ”; hoặc xuất ở chế độ tự động (tự loại)."))
    elif fact_flags:
        items.append(_item("facts", "warn", f"Cờ kiểm số liệu / tên ({len(fact_flags)})", " · ".join(f[:110] for f in fact_flags[:3]),
                           "Sửa số / tên cho khớp claims trước khi xuất."))
    else:
        items.append(_item("facts", "warn" if used_likely else "ok",
                           "Thông tin: " + (f"{len(used_likely)} ý chỉ có 1 nguồn" if used_likely else "đều đã kiểm chứng ≥ 2 nguồn"),
                           f"{sum(1 for v in cert.values() if v == 'verified')} đã kiểm chứng · {len(used_likely)} khá chắc (1 nguồn).",
                           "Ý chỉ có 1 nguồn: nguồn hiện trên hình; nên tìm thêm nguồn thứ hai nếu là chi tiết quan trọng." if used_likely else ""))
    if sc.get("quote") and len(str(sc["quote"].get("text", "")).split()) > int((cfg.raw.get("tintuc") or {}).get("max_quote_words", 25)):
        items.append(_item("quote", "warn", "Trích dẫn dài", "Trích nguyên văn dài từ bài báo dễ bị coi là chép nội dung.", "Rút ngắn trích dẫn."))

    # 4) TRẺ VỊ THÀNH NIÊN + NGƯỜI THẬT
    if MINOR.search(low) or _birth_minor(text):
        lvl = "high" if ups and not skip_unknown else "warn"
        items.append(_item("minor", lvl, "Tin có trẻ vị thành niên",
                           "Không nêu tên đầy đủ, trường, địa chỉ của trẻ; không hiện mặt trẻ nhận diện được (Luật Trẻ em, quyền hình ảnh — Bộ luật Dân sự Điều 32; "
                           "chính sách an toàn trẻ em của các nền tảng)." + (" Video có ảnh đính kèm — kiểm tra mặt trẻ đã che/làm mờ chưa." if ups else ""),
                           "Chỉ dùng tên viết tắt; ảnh có mặt trẻ → làm mờ trước khi đính kèm hoặc không dùng."))
    persons = [str((ln.get("person") or {}).get("name") or "") for ln in lines if (ln.get("person") or {}).get("name")]
    if persons:
        items.append(_item("persons", "ok", f"Nêu tên người/cơ quan: {len(set(persons))}", "Thanh tên chỉ là chữ, lấy đúng như nguồn; không vẽ chân dung người thật."))

    # 5) CHỦ ĐỀ NHẠY CẢM — quảng cáo bị hạn chế
    topics = [k for k, kws in SENSITIVE.items() if any(re.search(r"(?<![a-zà-ỹ])" + re.escape(w) + r"(?![a-zà-ỹ])", low) for w in kws)]
    if topics or sc.get("sensitive"):
        items.append(_item("sensitive", "warn", "Chủ đề nhạy cảm: " + (", ".join(topics) or "nhạy cảm"),
                           "Video vẫn đăng được nhưng YouTube có thể gắn biểu tượng vàng (hạn chế quảng cáo); Facebook/TikTok có thể giảm đề xuất. "
                           "Chính trị, bầu cử, y tế bị soát thông tin sai lệch chặt hơn.",
                           "Giữ giọng trung lập, không giật tít; tiêu đề/ảnh bìa không dùng từ ngữ bạo lực; ghi nguồn chính thức.",
                           ("youtube", "facebook", "tiktok")))
    cuts = [c.get("tpl") for c in props.get("cutscenes") or []]
    vio = [VIOLENT_CUTS[c] for c in cuts if c in VIOLENT_CUTS]
    if vio:
        items.append(_item("violence", "warn", "Hoạt hình có cảnh bạo lực: " + ", ".join(dict.fromkeys(vio)),
                           "Hoạt hình hài, không máu me — thường được phép, nhưng cảnh súng/nổ trong tin có thật có thể bị hạn chế quảng cáo hoặc giảm đề xuất.",
                           "Không dùng với tin có người chết (hệ thống đã tự tránh); có thể tắt ở config tintuc.cutscenes.",
                           ("youtube", "tiktok")))

    # 6) VIDEO THAM KHẢO / NỘI DUNG DÙNG LẠI
    if proj.get("ref_video"):
        sim = [f for f in proj.get("flags") or [] if "giống lời video tham khảo" in f]
        items.append(_item("reused", "warn" if sim else "ok", "Video tham khảo: " + (f"{len(sim)} câu giống lời video gốc" if sim else "chỉ dùng làm đầu mối"),
                           "Không dùng hình/tiếng của video tham khảo trong video." + (" Câu nói giống lời video gốc dễ bị coi là nội dung dùng lại (không được kiếm tiền)." if sim else ""),
                           "Viết lại các câu bị cờ bằng lời của mình." if sim else ""))
    else:
        items.append(_item("reused", "ok", "Nội dung tự làm", "Kịch bản viết lại bằng lời mình từ nhiều nguồn, hình vẽ bằng code — đạt tiêu chí nội dung gốc."))

    # tổng hợp theo nền tảng
    plats = {}
    for p, label in PLATFORMS.items():
        mine = [it for it in items if p in it["platforms"]]
        lv = max((it["level"] for it in mine), key=LEVELS.get, default="ok")
        plats[p] = {"label": label, "level": lv, "level_vi": LEVEL_VI[lv],
                    "reasons": [it["title"] for it in mine if it["level"] == lv and lv != "ok"]}
    overall = max((v["level"] for v in plats.values()), key=LEVELS.get)
    return {"name": name, "lang": lang, "level": overall, "level_vi": LEVEL_VI[overall], "platforms": plats,
            "items": sorted(items, key=lambda it: -LEVELS[it["level"]]), "skipUnknownPhotos": skip_unknown,
            "hasUnknownPhotos": any(is_unknown(u) for u in ups),
            "note": "Khuyến nghị thận trọng, không phải tư vấn pháp lý — chính sách nền tảng thay đổi thường xuyên."}


def report_md(a: dict) -> list[str]:
    icon = {"ok": "✅", "warn": "⚠️", "high": "⛔"}
    out = ["## Kiểm tra an toàn khi đăng", "", f"- Tổng: {icon[a['level']]} {a['level_vi']} · "
           + " · ".join(f"{v['label']}: {v['level_vi']}" for v in a["platforms"].values()), ""]
    for it in a["items"]:
        out.append(f"- {icon[it['level']]} **{it['title']}** — {it['detail']}" + (f" → {it['fix']}" if it["fix"] else ""))
    out += ["", f"_{a['note']}_", ""]
    return out
