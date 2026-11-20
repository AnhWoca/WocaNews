"""Skill video-tin-tuc-su-kien: video tin ngắn 9:16, người dẫn = nam chính cạnh thẻ thông tin.

CẦN MẠNG (bước research): Claude Code dùng WebSearch/WebFetch tìm + đối chiếu 2–3 nguồn độc lập.
research → project/<tên>/script.json (nguồn, claim + độ chắc, kịch bản hook→what→why→unclear→close, trích dẫn ≤ 1, SEO)
           + claims.md (claim | nguồn | độ chắc). Sự kiện nhạy cảm mà nguồn chưa rõ → DỪNG hỏi người dùng (cả khi --auto).
approve  → duyệt claims + kịch bản.
build    → đọc kịch bản (TTS offline, giọng nam chính), phụ đề theo mốc chữ, thẻ thông tin + nguồn, dấu ngày,
           nhạc nền CC0 nhẹ, -14 LUFS. --auto: bỏ mọi câu dựa trên thông tin CHƯA kiểm chứng.
Đầu ra output/<tên>/<lang>/: final.mp4, subtitles.srt, script.json, claims.md, seo.txt, report.md, thumbnail.jpg, cover.jpg.
"""
from __future__ import annotations

import datetime as dt
import json
import re
import shutil
import subprocess
import time
from pathlib import Path

import numpy as np

from . import checks, media
from .config import ROOT, output_dir, project_dir
from .settings import FX, SETTING_HINT, THEMES, TOD
from .boicanh import prompt_hint as boicanh_hint
from .overlay import STICKER_NAMES, sticker_names, sticker_prompt, claude_json, duck_music, group_words, groups_to_frames, pick_track
from .subs import to_srt

STUDIO = ROOT / "studio"
SR = media.SR
W, H, FPS = 1080, 1920, 30
MOTION = {"cutout": 2, "kawaii": 1, "mascot": 1}
PARTS = ["hook", "what", "why", "unclear", "close"]
CERT_VI = {"verified": "Đã kiểm chứng (≥ 2 nguồn độc lập)", "likely": "Khá chắc (1 nguồn uy tín)", "unverified": "CHƯA kiểm chứng"}
LANG_NAME = {"vi": "tiếng Việt", "en": "tiếng Anh"}
# Phong cách tin (chọn khi tạo, đổi được khi dựng): cùng nguồn/kiểm chứng/kịch bản/giọng, khác phần HÌNH
FORMATS = {"hoat-hinh": "Hoạt hình (người dẫn + thẻ thông tin)", "ban-tin": "Bản tin ảnh (ảnh có giấy phép, thanh tên, thẻ số liệu)"}
COMPOSITION = {"hoat-hinh": "VoiceStory", "ban-tin": "BanTin"}
BANTIN_RULE = """
PHONG CÁCH "BẢN TIN ẢNH" (video không có người dẫn — mỗi câu là MỘT khung hình kiểu bản tin mạng xã hội):
- Thêm khóa gốc "category": chuyên mục 1–2 chữ IN HOA (vd THỜI SỰ, CÔNG NGHỆ, THẾ GIỚI, KHOA HỌC, ĐỜI SỐNG) và "headline": tiêu đề cảnh mở 6–10 chữ, mạnh, đúng sự thật.
- beat "photo" cho khoảng 50–70% số câu (ưu tiên hook, what, why): query TIẾNG ANH tả CẢNH/VẬT/ĐỊA ĐIỂM/HIỆN TƯỢNG cụ thể của câu (vd "gas cylinder shop fire", "Ho Chi Minh City street night"); KHÔNG chân dung/người nhận diện được. Câu có số liệu → beat counter/bars/compare; câu liệt kê → steps; câu có mốc thời gian → steps (items theo thứ tự thời gian).
- "person" (không bắt buộc) ở câu NHẮC TÊN một người/cơ quan có trong nguồn: {{"name": "Tên đúng như nguồn", "role": "chức danh ngắn ≤ 6 chữ"}} → hiện thanh tên dưới ảnh. KHÔNG dùng cho nghi phạm, nạn nhân, trẻ vị thành niên.
- Câu cuối (close) là câu hỏi mời bình luận — trùng "question"."""
TONE = {"trung-lap": "trung lập, rõ ràng, điềm tĩnh",
        "hai-nhe": "hài nhẹ, thân thiện nhưng KHÔNG đùa cợt về nạn nhân/thiệt hại, vẫn trung lập về quan điểm",
        "sieu-hai": ("SIÊU HÀI: dí dỏm hết cỡ — chơi chữ, so sánh bất ngờ, phản ứng cường điệu, câu chốt có miếng hài; NHƯNG sự thật/số liệu "
                     "giữ nguyên, KHÔNG chế giễu nạn nhân, trẻ vị thành niên, người bị thương/tử vong, KHÔNG xúc phạm ai. Tin có thương vong, "
                     "thiên tai, tội phạm nghiêm trọng → tự hạ xuống mức hài nhẹ")}
ARTICLE_RULE = """
NỘI DUNG BÀI BÁO người dùng dán (chưa rõ đăng ở đâu — là ĐẦU MỐI chính, không tự động là nguồn đã kiểm chứng):
<<<
{article}
>>>
- Xác định bài này của báo nào (WebSearch vài câu đặc trưng) → đưa bài gốc vào "sources" nếu tìm được; rồi TÌM THÊM nguồn CHÍNH THỨC
  (cơ quan chức năng, cổng thông tin công an/chính phủ, hãng tin lớn) để đối chiếu và BỔ SUNG thông tin (bối cảnh, quy định, mức phạt theo
  văn bản pháp luật, diễn biến mới). Claim chỉ có trong bài dán, không tìm được nguồn nào khác → "likely" kèm note "chỉ có trong bài người dùng đưa".
- Viết lại bằng lời mình, không chép câu của bài. Giữ nguyên số liệu, ngày tháng; tên viết tắt giữ viết tắt (trẻ vị thành niên KHÔNG nêu tên).
- Thêm 2–4 beat "photo" (ảnh tự do giấy phép) ở các câu tả CẢNH/VẬT/ĐỊA ĐIỂM của tin (xe, đường phố, biển báo, trụ sở…), không người nhận diện được."""
# Ảnh kho (Wikimedia/Openverse) TẮT theo người dùng (2026-11-19: hay không liên quan tin) → mọi khung hình minh họa VẼ BẰNG CODE.
DRAW_RULE = """
MINH HỌA VẼ BẰNG CODE (KHÔNG dùng ảnh kho, KHÔNG beat "photo" — trừ ảnh người dùng đính kèm nếu có):
- Mỗi câu có "bg" BÁM SÁT vật / nơi chốn / hành động CỤ THỂ của chính câu đó (vd: lái ô tô trên phố → road hoặc traffic_jam + tod theo giờ;
  trụ sở/đội CSGT → vẽ mới s_police_station; phạt tiền → finance; trường học → classroom…). Đổi cảnh khi ý đổi, không lặp một cảnh quá 2 câu liền.
- Thư viện không có cảnh đủ sát → VẼ MỚI trong "new_scenes" (2–4 cảnh/video cho các nơi/vật quan trọng nhất của tin), đủ chi tiết để người xem
  nhận ra ngay (đồ vật đặc trưng bằng rect/ellipse/poly: vô lăng, biển báo, bàn làm việc, xe…). KHÔNG chữ, KHÔNG logo, KHÔNG người thật.
- card.sticker chọn hình dán đúng vật/ý của câu (xe, tiền, cảnh báo…) để minh họa thêm."""
PHOTO_LINE = '- beat "photo" cho khoảng 50–70% số câu (ưu tiên hook, what, why): query TIẾNG ANH tả CẢNH/VẬT/ĐỊA ĐIỂM/HIỆN TƯỢNG cụ thể của câu (vd "gas cylinder shop fire", "Ho Chi Minh City street night"); KHÔNG chân dung/người nhận diện được. Câu có số liệu → beat counter/bars/compare; câu liệt kê → steps; câu có mốc thời gian → steps (items theo thứ tự thời gian).'
ARTICLE_PHOTO_LINE = '- Thêm 2–4 beat "photo" (ảnh tự do giấy phép) ở các câu tả CẢNH/VẬT/ĐỊA ĐIỂM của tin (xe, đường phố, biển báo, trụ sở…), không người nhận diện được.'
ARTICLE_DRAW_LINE = "- Minh họa: bối cảnh vẽ bằng code bám sát từng câu (vẽ cảnh mới khi thiếu) — KHÔNG ảnh kho."
PHOTO_GEN = ' · photo {{query: "từ khóa TIẾNG ANH để tìm ảnh tự do giấy phép", caption: "chú thích ngắn"}} — 1–3 ảnh, CHỈ cảnh/vật/địa điểm/hiện tượng, KHÔNG chân dung hay người nhận diện được.'


def strip_spoken_sources(sc: dict) -> int:
    """Bỏ cụm ĐỌC tên nguồn ("Theo VnExpress, …", "…, theo báo Tuổi Trẻ.") khỏi lời đọc — nguồn chuyển vào card.source (chữ nhỏ trên hình).
    Chỉ bỏ khi tên khớp một nguồn trong sources (không đụng "theo quy định", "theo CSGT cho biết"…). Trả số câu đã sửa."""
    names = [str(s.get("name") or "").strip() for s in sc.get("sources") or [] if str(s.get("name") or "").strip()]
    if not names:
        return 0
    low_names = [n.lower() for n in names]

    def match(x: str) -> str | None:
        x = re.sub(r"^(báo|trang|tờ|thông tin từ|số liệu (của|từ))\s+", "", x.strip().lower())
        for n, ln in zip(names, low_names):
            core = re.sub(r"^(báo|tạp chí|trang)\s+", "", ln)
            if x and (x == ln or x == core or (len(x) >= 4 and (x in ln or core in x))):
                return n
        return None

    fixed = 0
    lead = re.compile(r"^\s*(?:Theo|Dẫn)\s+([^,.;:]{2,60}?)\s*[,:]\s*", re.I)
    tail = re.compile(r"\s*[,–-]\s*(?:theo|dẫn)\s+([^,.;:]{2,60}?)\s*([.!?…]?)\s*$", re.I)
    for ln in sc.get("lines") or []:
        t = str(ln.get("text") or "")
        src = None
        m = re.match(r"^\s*(?:Cũng\s+)?theo\s+(?:báo|nguồn|trang)\s+(?:này|trên|đó)\s*,\s*", t, re.I)  # "Cũng theo báo này, …"
        if m:
            t = t[m.end():]
            ln["text"] = t[:1].upper() + t[1:]
            fixed += 1
            continue
        m = lead.match(t)
        if m and (src := match(m.group(1))):
            t = t[m.end():]
            t = t[:1].upper() + t[1:]
        else:
            m = tail.search(t)
            if m and (src := match(m.group(1))):
                t = t[: m.start()] + (m.group(2) or ".")
        if src:
            ln["text"] = t
            card = ln.setdefault("card", {}) if isinstance(ln.get("card"), dict) or ln.get("card") is None else ln["card"]
            if isinstance(card, dict) and not card.get("source"):
                card["source"] = src
            fixed += 1
    return fixed


def _fmt_rule(fmt: str, stock: bool) -> str:
    """Luật riêng theo phong cách + nguồn hình: Bản tin ảnh không ảnh kho → khung hình là minh họa vẽ bằng code."""
    if fmt != "ban-tin":
        return "" if stock else DRAW_RULE
    if stock:
        return BANTIN_RULE
    return BANTIN_RULE.replace(PHOTO_LINE, "- Câu có số liệu → beat counter/bars/compare; câu liệt kê → steps; câu có mốc thời gian → steps (items theo thứ tự thời gian).") + DRAW_RULE


ENDING_RULE = """
CÂU KẾT người dùng muốn (giữ ý chính): “{ending}”
- Câu CUỐI CÙNG của video (part close) = câu kết này VIẾT LẠI cho hay hơn, tự nhiên khi đọc, hợp giọng điệu, ≤ 22 chữ; không thêm thông tin mới.
- Ghi "ending_options": 3 phương án viết lại (phương án 1 = câu đã dùng). Nếu câu kết không phải câu hỏi thì câu close liền trước là câu hỏi mời bình luận ("question")."""
ENDING_CONTEXT_RULE = """
- Ngữ cảnh người dùng mô tả thêm (KHÔNG phải nguồn tin, chỉ để câu kết trúng ý hơn): “{context}”. Chi tiết nguồn không xác nhận → không nói như sự thật."""
CONTEXT_RULE = """
NGỮ CẢNH người dùng mô tả (để ĐỀ XUẤT CÂU KẾT, KHÔNG phải nguồn tin): “{context}”
- Dựa vào ngữ cảnh + nội dung tin, tự viết câu kết đắt giá (câu cuối của part close, ≤ 22 chữ, hợp giọng điệu) và ghi "ending_options": 3 phương án (phương án 1 = câu đã dùng).
- Chi tiết trong ngữ cảnh mà nguồn không xác nhận → KHÔNG nói như sự thật (chỉ gợi nhẹ kiểu "người quay clip", "đoạn video lan truyền")."""
USER_PHOTO_RULE = """
ẢNH NGƯỜI DÙNG ĐÍNH KÈM: ảnh 1 = ảnh hook/thumbnail (đã tự gắn, KHÔNG dùng trong lines).
Ảnh phụ — đọc (Read) từng file để biết nội dung, rồi gắn mỗi ảnh vào ĐÚNG MỘT câu hợp nội dung nhất (ưu tiên what/why) bằng
"beat": {{"tpl": "photo", "mode": "full", "data": {{"user": <số thứ tự ảnh>, "caption": "chú thích ngắn đúng nội dung ảnh"}}}}:
{files}"""


REF_PHOTO_RULE = """
ẢNH MẪU TỪ TIN (người dùng chọn ở tab Nguồn Tin) — CHỈ ĐỂ VẼ LẠI BẰNG CODE, ảnh gốc TUYỆT ĐỐI KHÔNG đưa vào video:
{files}
- Đọc (Read) từng ảnh để hiểu cảnh: địa điểm, vật, hiện tượng, hành động, thời tiết/thời điểm.
- Chuyển MỖI ảnh thành minh họa vẽ bằng code ở câu hợp nội dung nhất: "bg" {{scene, fx, tod}} sát cảnh trong ảnh (thiếu bối cảnh
  hợp thì thêm vào "new_scenes" theo công thức lớp), "visual" 1–3 hình dán đúng vật trong ảnh, và "cutscene" nếu ảnh là cảnh hợp mẫu.
- Bố cục, góc nhìn, màu do mình tự dựng — KHÔNG sao chép khung hình/bố cục ảnh; KHÔNG vẽ chân dung người thật nhận diện được;
  KHÔNG chép chữ, logo, hình mờ (watermark) có trong ảnh.
- Ảnh KHÔNG phải nguồn tin: mọi thông tin vẫn lấy từ nguồn đã kiểm chứng. KHÔNG beat "photo" và không ghi đường dẫn các ảnh này vào JSON.
"""


def save_ref_photos(pdir: Path, files: list[str]) -> list[dict]:
    """Ảnh mẫu từ tin → project/<tên>/ref/anh-tin-<i>.<ext> (chỉ cho Claude xem lúc research, KHÔNG vào user_photos/video)."""
    ref = pdir / "ref"
    ref.mkdir(parents=True, exist_ok=True)
    for old in ref.glob("anh-tin-*"):
        old.unlink()
    out = []
    for i, f in enumerate(files):
        src = Path(f)
        if not src.is_file() or src.suffix.lower() not in IMG_EXT:
            raise SystemExit(f"Không đọc được ảnh mẫu (jpg/png/webp): {f}")
        dst = ref / f"anh-tin-{i + 1}{src.suffix.lower()}"
        shutil.copy2(src, dst)
        out.append({"file": f"ref/{dst.name}"})
    print(f"• Ảnh mẫu từ tin: {len(out)} — Claude xem để vẽ lại bằng code (ảnh gốc không vào video)", flush=True)
    return out


def drop_ref_photo_beats(sc: dict) -> int:
    """Chốt chặn: bỏ mọi đồ họa trỏ tới ảnh mẫu từ tin (anh-tin-…) — ảnh báo không bao giờ hiện trong video."""
    n = 0
    for ln in sc.get("lines") or []:
        bt = ln.get("beat")
        if bt and "anh-tin-" in json.dumps(bt, ensure_ascii=False):
            ln.pop("beat", None)
            n += 1
    if n:
        print(f"! Bỏ {n} đồ họa dùng ảnh mẫu từ tin (ảnh báo chỉ để vẽ lại, không hiện trong video)", flush=True)
    return n


def _save(p: Path, d) -> None:
    p.write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding="utf-8")


def _load(p: Path, default=None):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default


RESEARCH_PROMPT = """Bạn là biên tập viên tin tức video ngắn của WocaNews. Hôm nay là {today}.
Yêu cầu của người dùng:
{req}
Thời lượng video: {dur_text} → kịch bản {words_text} chữ {lang_name}. {length_rule} Giọng điệu: {tone}.

Việc cần làm:
1. Đọc (WebFetch) các link người dùng đưa (nếu có) và TÌM thêm (WebSearch) để có {smin}–{smax} NGUỒN ĐỘC LẬP (khác cơ quan chủ quản; ưu tiên hãng tin lớn, cơ quan chính thức). Ghi tên, url, ngày đăng.
   BẮT BUỘC trước khi viết: tìm và ĐỌC thêm ít nhất {extra} nguồn tham khảo KHÁC ngoài các link đã đưa (dù đã có nhiều link cùng tin) — báo khác, cơ quan chính thức, hãng tin quốc tế/trong nước — để đối chiếu số liệu, diễn biến, bối cảnh. Không tìm được thì ghi rõ vào "uncertain".
2. Tách các thông tin (claim) sẽ nói; mỗi claim ghi nguồn xác nhận và độ chắc: "verified" (≥ 2 nguồn độc lập khớp nhau), "likely" (1 nguồn uy tín, chưa có nguồn thứ hai), "unverified" (chưa kiểm chứng / các nguồn mâu thuẫn).
3. Viết kịch bản BẰNG LỜI CỦA MÌNH (không chép câu của báo), đúng thứ tự phần: hook → what (chuyện gì xảy ra) → why (vì sao quan trọng) → unclear (điều chưa rõ / sắp tới) → close (kết + MỘT câu hỏi mời bình luận). KHÔNG đọc tên nguồn trong lời (không "theo VnExpress", "theo báo…", "theo Tuổi Trẻ"…) — nguồn của MỖI câu ghi ở card.source (hiện chữ nhỏ trên hình); chỉ được nói chức danh/cơ quan khi chính họ là người phát ngôn/ra quyết định (vd "CSGT Hải Phòng cho biết"). Thông tin "unverified" KHÔNG được nói như sự thật — chỉ nhắc ở phần unclear là "chưa được xác nhận".
4. Tối đa MỘT trích dẫn ngắn (≤ {qmax} chữ), nguyên văn từ nguồn, ghi nguồn; tuyệt đối không bịa trích dẫn.
5. Quy tắc nhạy cảm: trung lập với chính trị, tôn giáo, vụ việc đang điều tra/xét xử; không suy đoán; không nêu tên người bị tình nghi; không mô tả ngoại hình người thật. Nếu sự kiện thuộc nhóm nhạy cảm ({sensitive}) MÀ nguồn chưa rõ hoặc mâu thuẫn → đặt "stop": true, ghi "stop_reason" và KHÔNG viết lines.

{video_rule}
Viết file {path} (JSON UTF-8) đúng khuôn:
{{
  "stop": false, "stop_reason": "", "sensitive": false,
  "topic": "chủ đề ngắn", "event_date": "YYYY-MM-DD",
  "sources": [{{"id": "s1", "name": "Tên báo/cơ quan", "url": "https://...", "date": "YYYY-MM-DD", "title": "tiêu đề bài"}}],
  "claims": [{{"id": "c1", "text": "thông tin", "sources": ["s1", "s2"], "certainty": "verified", "note": ""}}],
  "lines": [{{"part": "hook", "text": "câu đọc ≤ 22 chữ", "claims": ["c1"],
             "card": {{"heading": "≤ 5 chữ", "points": ["≤ 7 chữ"], "sticker": "check", "source": "tên nguồn ngắn hoặc null"}},
             "bg": {{"scene": "night_sky", "fx": "none", "tod": "night"}}, "visual": ["1–3 hình dán đúng VẬT/ĐỐI TƯỢNG câu nói tới"],
             "beat": {{"tpl": "counter", "mode": "full", "data": {{"from": 0, "to": 15, "unit": "vệt/giờ", "label": "lúc cực đại"}}}}}}],
  "quote": {{"text": "...", "source": "s1"}},
  "question": "câu hỏi mời bình luận (cũng là câu cuối của phần close)",
  "background": "bối cảnh vẽ hợp chủ đề tin, thuộc: {themes}",
  "hook": "chữ hook 3 giây ≤ 8 chữ", "thumb_title": "1–3 chữ",
  "thumb_headline": "tiêu đề ẢNH BÌA kiểu thẻ tin 10–18 chữ: 'NHÃN NGẮN: ý tin hấp dẫn' (vd 'SỢ ĐI SỢ: Cận cảnh màn rượt đuổi…'), đúng sự thật, không số chưa có trong claims", "title": "≤ 70 ký tự", "description": "1–2 câu NGẮN, tổng ≤ 160 ký tự, xúc tích, không lặp tiêu đề, KHÔNG ghi nguồn (hệ thống tự thêm)",
  "hashtags": {{"broad": ["#..."], "niche": ["#..."], "brand": ["#WocaNews"]}},
  "uncertain": ["..."]
}}
- beat (không bắt buộc, khoảng 40–60% số câu): ĐỒ HỌA CHUYỂN ĐỘNG minh họa đúng câu đó. mode "full" = màn toàn khung (thay người dẫn), "panel" = bảng nhỏ thay chỗ thẻ.
  tpl + data: title {{text ≤ 4 chữ, kicker?}} · counter {{from, to, unit?, label}} (CHỈ số có trong nguồn) · steps {{title?, items ≤ 4}} · compare {{left: {{label, value}}, right: {{label, value}}}}
  · quote {{text, by}} (chỉ trích dẫn duy nhất ở trên) · bars {{title?, items: [{{label, value}}], unit?}} · icons {{title?, items: [{{icon ∈ {stickers}, label}}]}}
  · cta {{keyword, title?, sub?}} (câu cuối) · photo {{query: "từ khóa TIẾNG ANH để tìm ảnh tự do giấy phép", caption: "chú thích ngắn"}} — 1–3 ảnh, CHỈ cảnh/vật/địa điểm/hiện tượng, KHÔNG chân dung hay người nhận diện được.
- bg (MỖI câu): bối cảnh vẽ phía sau người dẫn BÁM SÁT nội dung câu đó — câu nói về sông → river, cháy rừng → forest_fire + fx fire,
  mưa bão → fx storm, nhà cửa → house… Đổi bối cảnh khi ý đổi; câu mở/kết có thể dùng news_studio. scene ∈ {scene_hint};
  fx ∈ {fx}; tod ∈ {tod} (theo thời điểm câu nhắc tới, không nhắc thì day/morning/sunset tùy không khí). Đa dạng, đừng lặp một bối cảnh cả video.
- visual (MỖI câu): 1–3 hình dán vẽ sẵn minh họa ĐÚNG vật/đối tượng của câu (nói về vàng → gold; chứng khoán → stock; lãi suất → percent, bank; tiền/giá → coins, money; xăng → fuel; CSGT/công an → police; phạt/luật → gavel; biên bản → document; bằng lái → license; lái xe → steering, car; trường → school; bệnh viện → hospital; công ty/nhà máy → factory; mạng xã hội/clip → phone…), thuộc: {stickers}. Mỗi câu một bộ hình KHỚP câu đó.
- quote = null nếu không trích dẫn. sticker ∈ {stickers}. Mỗi câu một thẻ (card) tóm tắt ý chính của câu; card.source ghi nguồn khi câu nêu số liệu/khẳng định.
- Không viết chữ "{brand}" trong lines, hook, card, thumb_title. Chỉ ghi file {path}; không chạy lệnh shell.{format_rule}"""


def _claims_md(sc: dict, today: str) -> str:
    src = {s["id"]: s for s in sc.get("sources") or []}
    out = [f"# Bảng kiểm chứng — {sc.get('topic', '')}", "", f"- Ngày lập: {today} · sự kiện: {sc.get('event_date', '?')}",
           f"- Nguồn: {len(src)} — " + "; ".join(f"{s['name']} ({s.get('date', '?')})" for s in src.values()), "",
           "| # | Thông tin (claim) | Nguồn | Độ chắc | Ghi chú |", "|---|---|---|---|---|"]
    for c in sc.get("claims") or []:
        names = ", ".join(f"[{src[i]['name']}]({src[i].get('url', '')})" if i in src else i for i in c.get("sources") or [])
        out.append(f"| {c['id']} | {c['text']} | {names or '—'} | {CERT_VI.get(c.get('certainty'), c.get('certainty'))} | {c.get('note', '')} |")
    q = sc.get("quote")
    if q:
        out += ["", f"Trích dẫn duy nhất: “{q.get('text', '')}” — {src.get(q.get('source'), {}).get('name', q.get('source'))}"]
    out += ["", "## Nguồn", ""] + [f"- {s['id']}: {s['name']} — {s.get('title', '')} ({s.get('date', '?')}) {s.get('url', '')}" for s in src.values()]
    return "\n".join(out)


def check(cfg, sc: dict) -> list[str]:
    """Tự kiểm kịch bản tin: nguồn đủ, trích dẫn ≤ 1 và ngắn, cấu trúc phần, claim unverified không nói như sự thật, thương hiệu."""
    T = cfg.raw["tintuc"]
    flags = []
    srcs = sc.get("sources") or []
    if len({s.get("name", "").lower() for s in srcs}) < T["min_sources"]:
        flags.append(f"Chỉ có {len(srcs)} nguồn (cần ≥ {T['min_sources']} nguồn độc lập).")
    q = sc.get("quote")
    if q and len(str(q.get("text", "")).split()) > T["max_quote_words"]:
        flags.append(f"Trích dẫn dài {len(q['text'].split())} chữ (> {T['max_quote_words']}).")
    quoted = sum(len(re.findall(r"[“\"«]", ln.get("text", ""))) for ln in sc.get("lines") or [])
    if quoted > 2:
        flags.append("Kịch bản có nhiều hơn một trích dẫn (dấu ngoặc kép) — chỉ được một.")
    parts = [ln.get("part") for ln in sc.get("lines") or []]
    for p in PARTS:
        if p not in parts:
            flags.append(f"Kịch bản thiếu phần “{p}”.")
    if parts and [p for p in PARTS if p in parts] != sorted(set(parts), key=parts.index):
        flags.append("Thứ tự các phần không theo hook → what → why → unclear → close.")
    cert = {c["id"]: c.get("certainty") for c in sc.get("claims") or []}
    for ln in sc.get("lines") or []:
        bad = [c for c in ln.get("claims") or [] if cert.get(c) == "unverified"]
        if bad and ln.get("part") != "unclear":
            flags.append(f"Câu “{ln['text'][:60]}” dựa trên thông tin CHƯA kiểm chứng ({', '.join(bad)}) ngoài phần unclear.")
        if cfg.brand.lower() in json.dumps(ln, ensure_ascii=False).lower():
            raise SystemExit(f"DỪNG — câu/thẻ chứa chữ '{cfg.brand}': {ln['text'][:80]}")
    return flags + fact_guard(sc)


_UNIT = re.compile(r"(\d)(kg|km|mg|ml|ha|tấn|tỷ|tỉ|tr|đ|g|m|cm|mm|USD|usd|ký|lít|%)(?![A-Za-zÀ-ỹ\d])")
_NUM = re.compile(r"(?<![A-Za-zÀ-ỹ\d])\d+(?:[.,]\d+)*(?![A-Za-zÀ-ỹ\d])")  # bỏ mã dính chữ (PC07, U23, 5G)


def _nums(text: str) -> set[str]:
    """Các con số trong câu, chuẩn hóa (1.250 = 1,250 = 1250; bỏ số 0 đầu)."""
    # số dính liền đơn vị (13kg, 2km, 100tr, 5%) vẫn là số liệu → tách ra trước khi tìm; mã như PC07, U23, 5G vẫn bỏ qua
    text = _UNIT.sub(r"\1 \2", text or "")
    return {re.sub(r"[.,]", "", n).lstrip("0") or "0" for n in _NUM.findall(text)}


def fact_guard(sc: dict) -> list[str]:
    """RÀO AN TOÀN (bằng code, không tốn Claude): mọi con số đọc trong câu / thẻ / đồ họa phải có trong thông tin đã ghi (claims)
    của chính câu đó (hoặc toàn bảng); tên ở thanh tên (person) phải xuất hiện trong claims/nguồn. Năm/ngày tháng cũng tính."""
    claims = {c["id"]: c.get("text", "") for c in sc.get("claims") or []}
    all_nums = set().union(*[_nums(t) for t in claims.values()]) if claims else set()
    src_text = " ".join(claims.values()) + " " + " ".join(f"{s.get('name', '')} {s.get('title', '')}" for s in sc.get("sources") or [])
    flags = []
    for ln in sc.get("lines") or []:
        own = set().union(*[_nums(claims.get(c, "")) for c in ln.get("claims") or []]) if ln.get("claims") else set()
        shown = ln.get("text", "") + " " + json.dumps((ln.get("beat") or {}).get("data") or {}, ensure_ascii=False) \
            + " " + json.dumps(ln.get("card") or {}, ensure_ascii=False)
        shown = re.sub(r'"(query|caption|candidates|pick|unit|icon|source|sticker|user)"\s*:\s*("[^"]*"|\[[^\]]*\]|[^,}]*)', "", shown)
        miss = [n for n in _nums(shown) if n not in own and n not in all_nums and len(n) > 0 and n not in {"0", "1", "2"}]
        if miss:
            flags.append(f"Kiểm số liệu: câu “{ln.get('text', '')[:60]}” có số {', '.join(sorted(miss))} không thấy trong thông tin đã kiểm chứng (claims).")
        per = ln.get("person") or {}
        nm = str(per.get("name") or "").strip()
        if nm and nm.lower() not in src_text.lower():
            flags.append(f"Kiểm tên: “{nm}” (thanh tên) không thấy trong claims/nguồn — bỏ hoặc sửa cho đúng nguồn.")
    return flags


_COMMA = re.compile(r"\s*[,，](?!\d)|(?<!\d)[,，]")


def sub_text(t: str) -> str:
    """Chữ phụ đề hiển thị: bỏ dấu phẩy (trừ số thập phân như 1,5), các dấu khác giữ nguyên."""
    return re.sub(r"\s{2,}", " ", _COMMA.sub("", t or "")).strip() if "," in (t or "") or "，" in (t or "") else t


# ------------------------------------------------------------------ ảnh thật (có giấy phép, người dùng chọn)
def find_photos(cfg, sc: dict, per: int | None = None) -> list[str]:
    """Bước research: tìm ảnh ứng viên cho mỗi đồ họa "photo" (CẦN MẠNG). Ảnh CHƯA được tải — chỉ lưu danh sách để người dùng chọn."""
    from .images import candidates

    I = cfg.raw.get("images") or {}
    if not I.get("enabled", True):
        return []
    flags = []
    for k, ln in enumerate(sc.get("lines") or []):
        bt = ln.get("beat")
        if not isinstance(bt, dict) or bt.get("tpl") != "photo" or (bt.get("data") or {}).get("user"):
            continue  # ảnh người dùng đính kèm: không tìm
        q = str((bt.get("data") or {}).get("query") or "").strip()
        if not q:
            continue
        print(f"• CẦN MẠNG — tìm ảnh tự do giấy phép cho câu {k + 1}: “{q}”...", flush=True)
        cands, errs = candidates(q, int(per or I.get("per_query", 4)))
        ws = q.split()
        for alt in ([" ".join(ws[-3:]), " ".join(ws[-2:]), " ".join(ws[:2])] if len(ws) > 2 else []):  # tìm lùi: bớt địa danh/chi tiết
            if cands or not alt or alt == q:
                continue
            print(f"  ↳ không có ảnh — thử từ khóa ngắn hơn: “{alt}”", flush=True)
            cands, e2 = candidates(alt, int(per or I.get("per_query", 4)))
            errs += e2
            if cands:
                bt["data"]["query_used"] = alt
        bt.setdefault("data", {})["candidates"] = cands
        bt["data"].setdefault("pick", None)
        if errs:
            flags.append(f"Tìm ảnh “{q}” lỗi một phần: {'; '.join(errs)[:200]}")
        if not cands:
            flags.append(f"Không tìm được ảnh CC0/phạm vi công cộng/CC BY cho “{q}” — câu {k + 1} sẽ không có ảnh.")
    return flags


def use_photo(cfg, pdir: Path, pub: Path, sc: dict, ln: dict, auto: bool) -> dict | None:
    """Bước dựng: tải ảnh ĐÃ CHỌN (data.pick) — hoặc ảnh đầu khi --auto và images.auto_pick — vào project/<tên>/media, chép vào public."""
    from .images import credit, download

    I = cfg.raw.get("images") or {}
    data = (ln.get("beat") or {}).get("data") or {}
    cands = data.get("candidates") or []
    pick = data.get("pick")
    if not I.get("enabled", True) and not data.get("user"):
        return None  # ảnh kho đã tắt → chỉ dùng ảnh người dùng đính kèm; câu này dùng minh họa vẽ bằng code
    if pick is None and auto and I.get("auto_pick"):  # tự chọn: thử lần lượt từ ảnh đầu, ảnh tải lỗi thì sang ảnh kế
        for k, c in enumerate(cands):
            try:
                got = use_photo(cfg, pdir, pub, sc, {"beat": {"data": {**data, "pick": k}}}, False)
            except Exception as e:  # noqa: BLE001
                print(f"  ! Ảnh {k + 1} tải lỗi ({str(e)[:80]}) — thử ảnh kế tiếp", flush=True)
                continue
            if got:
                return got
        return None
    if not isinstance(pick, int) or not (0 <= pick < len(cands)):
        return None
    c = cands[pick]
    if c.get("user"):  # ảnh người dùng đính kèm (file trong project/<tên chính>/media)
        if skip_photo(cfg, _load(pdir / "project.json", {}) or {}, pdir.name, c["file"]):
            return None
        src = cfg.path("projects") / c["file"]
        if not src.exists():
            return None
        (pub / "photos").mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, pub / "photos" / src.name)
        return {"image": f"photos/{src.name}", "credit": c.get("credit") or None, "caption": data.get("caption", ""), "_meta": c}
    import hashlib

    h = hashlib.sha1(c["url"].encode("utf-8")).hexdigest()[:12]
    ext = ".png" if c["url"].lower().split("?")[0].endswith(".png") else ".jpg"
    local = pdir / "media" / f"{h}{ext}"
    if not local.exists():
        print(f"• CẦN MẠNG — tải ảnh đã chọn: {c['title'][:60]} ({c['license']})...", flush=True)
        download(c, local)
    (pub / "photos").mkdir(parents=True, exist_ok=True)
    dst = pub / "photos" / local.name
    if not dst.exists():
        shutil.copy2(local, dst)
    return {"image": f"photos/{local.name}", "credit": credit(c), "caption": data.get("caption", ""), "_meta": c}


# ------------------------------------------------------------------ ảnh người dùng đính kèm (ảnh 1 = hook, các ảnh sau = ảnh phụ trong tin)
IMG_EXT = {".jpg", ".jpeg", ".png", ".webp"}


def save_user_photos(cfg, pdir: Path, name: str, files: list[str], credit: str = "", rights: str = "") -> list[dict]:
    """Chép ảnh đính kèm vào project/<tên>/media/user-<i>.<ext>; trả [{file (tương đối thư mục project), credit}]."""
    (pdir / "media").mkdir(parents=True, exist_ok=True)
    for old in (pdir / "media").glob("user-*"):
        old.unlink()
    out = []
    for i, f in enumerate(files):
        src = Path(f)
        if not src.is_file() or src.suffix.lower() not in IMG_EXT:
            raise SystemExit(f"Không đọc được ảnh đính kèm (jpg/png/webp): {f}")
        dst = pdir / "media" / f"user-{i + 1}{src.suffix.lower()}"
        shutil.copy2(src, dst)
        entry = {"file": f"{name}/media/{dst.name}", "credit": (credit or "").strip()[:60] or None}
        from .safety import RIGHTS as _RIGHTS

        if rights in _RIGHTS:  # căn cứ quyền người dùng khai báo khi tải ảnh lên (hồ sơ .rights.json nếu có sẽ ghi đè)
            entry["rights"] = {"basis": rights, "basisLabel": _RIGHTS[rights][0], "confirmedAt": time.strftime("%Y-%m-%dT%H:%M:%S")}
        # ảnh chọn từ tab Nguồn Tin: kèm hồ sơ quyền dùng (<ảnh>.rights.json) → nguồn riêng từng ảnh + giữ hồ sơ trong dự án
        rights = src.with_name(src.name + ".rights.json")
        if rights.is_file():
            try:
                r = json.loads(rights.read_text(encoding="utf-8"))
                shutil.copy2(rights, dst.with_name(dst.name + ".rights.json"))
                entry["credit"] = str(r.get("credit") or "").strip()[:60] or entry["credit"]
                entry["rights"] = {k: r.get(k) for k in ("basis", "basisLabel", "url", "story", "confirmedAt")}
            except (OSError, ValueError):
                pass
        out.append(entry)
    print(f"• Ảnh đính kèm: {len(out)} (ảnh 1 = hook/thumbnail{', ' + str(len(out) - 1) + ' ảnh phụ' if len(out) > 1 else ''})", flush=True)
    return out


def _user_cand(u: dict, i: int) -> dict:
    return {"user": True, "file": u["file"], "url": f"user:{u['file']}", "thumb": f"/proj/{u['file']}", "title": f"Ảnh đính kèm {i + 1}",
            "creator": u.get("credit") or "Bạn đính kèm", "src": "Ảnh đính kèm", "license": "Ảnh của bạn", "page": "",
            "credit": f"Ảnh: {u['credit']}" if u.get("credit") else None}


def attach_user_photos(sc: dict, ups: list[dict]) -> list[str]:
    """Ảnh phụ (2..n) → beat photo của câu Claude chọn (data.user = số thứ tự); ảnh chưa gắn → câu chưa có đồ họa (ưu tiên what/why)."""
    if len(ups) < 2:
        return []
    lines = sc.get("lines") or []
    used = set()
    for ln in lines:
        d = ((ln.get("beat") or {}).get("data") or {}) if (ln.get("beat") or {}).get("tpl") == "photo" else {}
        try:
            k = int(d.get("user") or 0)
        except (TypeError, ValueError):
            k = 0
        if 2 <= k <= len(ups) and k not in used:
            used.add(k)
            d.update({"user": k, "candidates": [_user_cand(ups[k - 1], k - 1)], "pick": 0})
        elif d.get("user"):
            ln.pop("beat", None)
    free = sorted((i for i, ln in enumerate(lines) if not ln.get("beat") and ln.get("part") not in ("hook", "close")),
                  key=lambda i: (lines[i].get("part") not in ("what", "why"), i))
    flags = []
    for k in range(2, len(ups) + 1):
        if k in used:
            continue
        if not free:
            flags.append(f"Ảnh đính kèm {k} chưa có câu nào để gắn — chọn lại ở bước Nguồn & Kịch Bản hoặc viết thêm câu.")
            continue
        i = free.pop(0)
        lines[i]["beat"] = {"tpl": "photo", "mode": "full", "data": {"user": k, "caption": "", "candidates": [_user_cand(ups[k - 1], k - 1)], "pick": 0}}
    return flags


def voice_for(cfg, proj: dict, name: str, lang: str) -> str | None:
    """Giọng đọc người dùng chọn khi tạo tin (project.json.voices[lang]); bản ngôn ngữ phụ lấy từ dự án chính."""
    from .voices import valid

    vs = proj.get("voices") or {}
    if not vs.get(lang) and (proj.get("pair") or {}).get("main") not in (None, name):
        vs = (_load(project_dir(cfg, proj["pair"]["main"]) / "project.json", {}) or {}).get("voices") or {}
    v = vs.get(lang)
    return v if valid(lang, v, cfg) else None


def _main_proj(cfg, proj: dict, name: str) -> dict:
    m = (proj.get("pair") or {}).get("main")
    return proj if m in (None, name) else (_load(project_dir(cfg, m) / "project.json", {}) or {})


def skip_photo(cfg, proj: dict, name: str, file: str) -> bool:
    """Người dùng bật "Không dùng ảnh chưa rõ quyền" và ảnh này chưa rõ quyền → không đưa vào video."""
    from .safety import is_unknown

    mp = _main_proj(cfg, proj, name)
    if not mp.get("skip_unknown_photos"):
        return False
    return any(u.get("file") == file and is_unknown(u) for u in mp.get("user_photos") or [])


def user_hook_photo(cfg, proj: dict, name: str, pub: Path) -> dict | None:
    """Ảnh 1 người dùng đính kèm (ở dự án này hoặc dự án chính của cặp ngôn ngữ) → public/photos; trả {image, credit}."""
    ups = proj.get("user_photos")
    if not ups and (proj.get("pair") or {}).get("main") not in (None, name):
        ups = (_load(project_dir(cfg, proj["pair"]["main"]) / "project.json", {}) or {}).get("user_photos")
    if not ups or skip_photo(cfg, proj, name, ups[0]["file"]):
        return None
    src = cfg.path("projects") / ups[0]["file"]
    if not src.exists():
        return None
    (pub / "photos").mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, pub / "photos" / src.name)
    return {"image": f"photos/{src.name}", "credit": f"Ảnh: {ups[0]['credit']}" if ups[0].get("credit") else None}


# ------------------------------------------------------------------ video tham khảo (đầu vào thứ ba: file video)
VIDEO_RULE = """
VIDEO THAM KHẢO người dùng đưa (KHÔNG phải nguồn tin — chỉ là đầu mối):
- Thời lượng {dur:.0f} s, ngôn ngữ nói: {vlang}. Lời chép tự động (whisper, có thể sai chính tả, tên riêng):
«{transcript}»
- Ảnh ghép {n} khung hình theo thời gian: {contact} — DÙNG Read để xem: logo kênh/đài/báo, chữ trên màn hình, tên người, địa danh, ngày tháng, số liệu.
VIỆC THÊM với video:
a) Xác định video nói về SỰ KIỆN gì, khi nào, ở đâu; nguồn gốc (kênh/báo/đài nào nếu nhận ra từ logo/lời nói).
b) Tìm bài gốc + nguồn CHÍNH THỨC/độc lập để kiểm chứng (cơ quan nhà nước, hãng tin lớn, trang chính thức). Video KHÔNG tính vào số nguồn.
c) Điều video khẳng định mà nguồn chính thức nói khác/không xác nhận → KHÔNG nói như sự thật (chỉ nhắc ở phần unclear).
d) Viết kịch bản BẰNG LỜI CỦA MÌNH theo phong cách của mình — KHÔNG chép câu, cách mở bài hay câu chốt của video.
e) Thêm vào JSON khóa "ref_video": {{"event": "sự kiện", "origin": "kênh/nguồn video nếu nhận ra, không thì null", "claims_in_video": ["điều video khẳng định"], "mismatch": ["điều video nói khác/chưa được nguồn chính thức xác nhận"]}}.
f) Không xác định được sự kiện hoặc không tìm thấy nguồn đáng tin nào → "stop": true, "stop_reason" nêu rõ."""


def analyze_video(cfg, pdir: Path, video: Path) -> dict:
    """Video tham khảo: tách tiếng → chép lời (whisper, offline) + khung hình → ảnh ghép để Claude đọc chữ/logo trên màn hình.
    Không chép video vào dự án (chỉ lưu đường dẫn); kết quả ở project/<tên>/ref/."""
    from .speech import transcribe

    if not video.is_file():
        raise SystemExit(f"Không thấy file video: {video}")
    ref = pdir / "ref"
    (ref / "frames").mkdir(parents=True, exist_ok=True)
    dur = media.duration(video)
    print(f"• Chép lời video tham khảo (whisper, offline) — {dur:.0f} giây...", flush=True)
    wav = media.extract_audio(video, ref / "audio.wav", 16000)
    A = cfg.raw.get("asr") or {}
    res = transcribe(cfg, wav, language=None, model=A.get("analyze_model") or A.get("model"))
    bad = [h.lower() for h in A.get("hallucinations") or []]
    segs = [sg for sg in res["segments"] if sg["text"].strip() and not any(b in sg["text"].lower() for b in bad)]
    text = " ".join(sg["text"].strip() for sg in segs)
    _save(ref / "transcript.json", {"language": res.get("language"), "segments": segs})
    (ref / "transcript.txt").write_text(text, encoding="utf-8")
    print("• Lấy khung hình (chữ trên màn hình, logo nguồn)...", flush=True)
    cuts = media.detect_scenes(video)
    n = 16
    even = [dur * (k + 0.5) / n for k in range(n)]
    times = sorted(set(round(t, 1) for t in (cuts[:8] + even)))
    while len(times) > n:  # giữ tối đa n khung, rải đều
        times = times[:: 2] if len(times) > 2 * n else times[: n]
    frames = []
    for k, t in enumerate(times):
        try:
            frames.append(media.grab_frame(video, min(t, max(0.0, dur - 0.2)), ref / "frames" / f"f{k:02d}.jpg", 540))
        except Exception:  # noqa: BLE001
            pass
    contact = ref / "contact.jpg"
    if frames:
        from PIL import Image, ImageDraw

        ims = [Image.open(f).convert("RGB") for f in frames]
        w = 360
        hs = [int(im.height * w / im.width) for im in ims]
        h = max(hs)
        cols = 4
        rows = (len(ims) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * w, rows * (h + 26)), "black")
        dr = ImageDraw.Draw(sheet)
        for k, (im, t) in enumerate(zip(ims, times)):
            x, y = (k % cols) * w, (k // cols) * (h + 26)
            sheet.paste(im.resize((w, int(im.height * w / im.width))), (x, y + 26))
            dr.text((x + 6, y + 6), f"{t:.1f}s", fill="yellow")
        sheet.save(contact, quality=88)
    info = {"path": str(video), "duration": round(dur, 1), "language": res.get("language"), "chars": len(text),
            "contact": contact.as_posix() if frames else None, "frames": len(frames)}
    print(f"  Lời: {len(text)} ký tự ({res.get('language')}) · {len(frames)} khung hình", flush=True)
    if len(text) < 20:
        print("  ⚠ Video gần như không có lời nói — Claude dựa chủ yếu vào chữ trên khung hình.", flush=True)
    return info


def ref_similarity(sc: dict, ref_text: str, limit: float = 0.6) -> list[str]:
    """Câu nào của mình còn GIỐNG lời video tham khảo ≥ limit → cờ (phải viết bằng lời của mình)."""
    from difflib import SequenceMatcher

    from .checks import norm

    sents = [norm(x) for x in re.split(r"(?<=[.!?…])\s+|\n+", ref_text or "") if len(x.split()) >= 4]
    wins = sents + [a + " " + b for a, b in zip(sents, sents[1:])]
    flags = []
    for ln in sc.get("lines") or []:
        t = norm(ln.get("text", ""))
        if len(t.split()) < 5 or not wins:
            continue
        best = max(SequenceMatcher(None, t, w).ratio() for w in wins)
        if best >= limit:
            flags.append(f"Câu “{ln['text'][:60]}” giống lời video tham khảo {best:.0%} — viết lại bằng lời của mình.")
    return flags


# ------------------------------------------------------------------ research
def research(cfg, name: str, links: list[str], brief: str, duration: int = 60, lang: str = "vi", tone: str = "trung-lap",
             style: str = "cutout", force: bool = False, fmt: str = "hoat-hinh", also: list[str] | None = None,
             video: str | None = None, article: str = "", ending: str = "", context: str = "",
             images: list[str] | None = None, image_credit: str = "", voices: dict | None = None, image_rights: str = "",
             ref_photos: list[str] | None = None) -> Path:
    t0 = time.time()
    T = cfg.raw["tintuc"]
    article, ending, context = (article or "").strip(), (ending or "").strip(), (context or "").strip()
    if not links and not brief and not video and not article:
        raise SystemExit("Cần --link (bài báo), --brief (mô tả ngắn), --article (nội dung bài báo) hoặc --video (video tham khảo).")
    if tone not in TONE:
        raise SystemExit(f"--tone phải là một trong: {', '.join(TONE)}")
    stock = bool((cfg.raw.get("images") or {}).get("enabled", True))  # False = không ảnh kho, minh họa vẽ bằng code
    if duration not in (0, 30, 60, 120, 180, 300, 480, 600):
        raise SystemExit("--duration phải là 0 (tự động), 30, 60, 120, 180, 300, 480 hoặc 600 (giây).")
    pdir = project_dir(cfg, name)
    pdir.mkdir(parents=True, exist_ok=True)
    proj = _load(pdir / "project.json", {})
    if proj and proj.get("type") != "tin-tuc":
        raise SystemExit(f"Dự án {name} đã có và không phải loại tin-tuc.")
    if fmt not in FORMATS:
        raise SystemExit(f"--format phải là một trong: {', '.join(FORMATS)}")
    sp = pdir / "script.json"
    today = dt.date.today().isoformat()
    uphotos = save_user_photos(cfg, pdir, name, images, image_credit, image_rights) if images else (proj.get("user_photos") or [])
    if images:
        proj["user_photos"] = uphotos
    refs = save_ref_photos(pdir, ref_photos) if ref_photos else (proj.get("ref_photos") or [])
    if ref_photos:
        proj["ref_photos"] = refs
    from .voices import valid as voice_ok

    vs = {k: v.strip() for k, v in (voices or {}).items() if voice_ok(k, (v or "").strip(), cfg)}
    if vs:
        proj["voices"] = {**(proj.get("voices") or {}), **vs}
        print("• Giọng đọc: " + ", ".join(f"{k} = {v}" for k, v in vs.items()), flush=True)
    vinfo, vrule = proj.get("ref_video"), ""
    if video and (force or not sp.exists() or not vinfo):
        vinfo = analyze_video(cfg, pdir, Path(video))
    if vinfo:
        tr = (pdir / "ref" / "transcript.txt").read_text(encoding="utf-8") if (pdir / "ref" / "transcript.txt").exists() else ""
        vrule = VIDEO_RULE.format(dur=vinfo["duration"], vlang=vinfo.get("language") or "?", transcript=(tr[:6000] + (" …(cắt bớt)" if len(tr) > 6000 else "")) or "(không có lời nói)",
                                  n=vinfo.get("frames", 0), contact=vinfo.get("contact") or "(không có)")
    print("• CẦN MẠNG — Claude tìm và đối chiếu nguồn (WebSearch/WebFetch)...", flush=True)
    if force or not sp.exists():
        if sp.exists():
            sp.unlink()
        hook_secs = float(cfg.raw.get("hook", {}).get("seconds", 1.8))
        wps = T["words_per_second"].get(lang, 2.6)
        nw = lambda d: int((d - hook_secs - 1.5 - 4) * wps)  # noqa: E731  (trừ ảnh hook + nghỉ + dừng cuối)
        if duration:
            words = nw(duration)
            dur_text, words_text = f"{duration} giây", f"khoảng {words}"
            length_rule = ("Viết ĐỦ độ dài này (±10%) để video đúng nhịp đọc tự nhiên: thiếu thì thêm bối cảnh, giải thích, "
                           "ví dụ, số liệu ĐÃ KIỂM CHỨNG trong nguồn; thừa thì gọn lại. KHÔNG bịa thêm để cho đủ.")
        else:  # Tự động: độ dài theo lượng thông tin kiểm chứng được
            words = nw(90)
            dur_text, words_text = "TỰ CHỌN theo lượng thông tin đã kiểm chứng (45–150 giây)", f"khoảng {nw(45)}–{nw(150)}"
            length_rule = "Tin ít diễn biến → ngắn (~60 giây); nhiều diễn biến/số liệu → dài hơn (~2 phút). Đọc với nhịp tự nhiên, không nhồi."
        req = "\n".join([f"- Link: {u}" for u in links] + ([f"- Mô tả: {brief}"] if brief else [])
                        + (["- Nội dung bài báo: xem phần NỘI DUNG BÀI BÁO bên dưới"] if article else [])
                        + (["- Video tham khảo: xem phần VIDEO THAM KHẢO bên dưới"] if vinfo else []))
        extra = ""
        if article:
            extra += (ARTICLE_RULE if stock else ARTICLE_RULE.replace(ARTICLE_PHOTO_LINE, ARTICLE_DRAW_LINE)).format(article=article[:12000] + (" …(cắt bớt)" if len(article) > 12000 else ""))
        if ending:  # câu kết người dùng nhập được ƯU TIÊN; có cả ngữ cảnh thì dùng ngữ cảnh để viết lại cho đắt
            extra += ENDING_RULE.format(ending=ending[:300])
            if context:
                extra += ENDING_CONTEXT_RULE.format(context=context[:600])
        elif context:
            extra += CONTEXT_RULE.format(context=context[:600])
        if len(uphotos) > 1:
            extra += USER_PHOTO_RULE.format(files="\n".join(f"  - ảnh {i + 1}: {(cfg.path('projects') / u['file']).as_posix()}" for i, u in enumerate(uphotos) if i))
        if refs:
            extra += REF_PHOTO_RULE.format(files="\n".join(f"  - ảnh mẫu {i + 1}: {(pdir / r['file']).as_posix()}" for i, r in enumerate(refs)))
        if (T.get("cutscenes") or {}).get("enabled", True):
            from .cutscenes import rule as cutscene_rule

            extra += cutscene_rule(cfg)
        if (T.get("intro") or {}).get("enabled", True):  # hook hoạt hình mở đầu 5–7 s tóm tắt tin — BẮT BUỘC mọi video
            from .cutscenes import intro_rule

            extra += intro_rule(cfg, LANG_NAME.get(lang, lang))
        vrule = (vrule + "\n" + extra).strip()
        prompt = RESEARCH_PROMPT.format(today=today, req=req, dur_text=dur_text, words_text=words_text, length_rule=length_rule, lang_name=LANG_NAME.get(lang, lang), tone=TONE.get(tone, tone),
                                        smin=T["min_sources"], smax=T["max_sources"], extra=int(T.get("extra_sources", 2)), qmax=T["max_quote_words"],
                                        sensitive=", ".join(T["sensitive_topics"]), path=sp.as_posix(), stickers=sticker_prompt(cfg), brand=cfg.brand,
                                        themes=", ".join(THEMES), scene_hint=boicanh_hint(cfg), fx=", ".join(FX), tod=", ".join(TOD),
                                        format_rule=_fmt_rule(fmt, stock), video_rule=vrule)
        if not stock:  # bỏ hướng dẫn ảnh kho trong danh sách đồ họa chung
            prompt = prompt.replace(PHOTO_GEN.replace("{{", "{").replace("}}", "}"), " (KHÔNG dùng photo — ảnh minh họa vẽ bằng code qua bg/new_scenes)")
        sc = claude_json(prompt, sp, "tìm nguồn, kiểm chứng, viết kịch bản", timeout=1500,
                         tools=("Read", "Write", "Edit", "WebSearch", "WebFetch"))
        if sc is None:
            raise SystemExit("Bước tìm nguồn cần Claude Code (lệnh claude) và mạng — không thấy lệnh claude.")
        if refs and drop_ref_photo_beats(sc):
            _save(sp, sc)
        if duration:  # kiểm độ dài kịch bản so với thời lượng chọn
            got = sum(len(str(ln.get("text", "")).split()) for ln in sc.get("lines") or [])
            if got < words * 0.85:
                print(f"! Kịch bản {got} chữ, ngắn hơn mức {words} chữ cho {duration} giây — video sẽ ngắn hơn (nguồn có thể không đủ thông tin).", flush=True)
    else:
        sc = _load(sp)
    if vinfo:
        proj["ref_video"] = vinfo
    if article or ending or context:
        proj.update({"article": article[:20000], "ending": ending, "context": context})
    proj.update({"type": "tin-tuc", "format": fmt, "lang": lang, "style": style, "tone": tone, "duration": duration, "links": links, "brief": brief,
                 "title": sc.get("title") or sc.get("topic") or name, "topic": sc.get("topic") or name, "created": proj.get("created") or time.time(),
                 "research_date": today, "analyze_secs": round(time.time() - t0, 1)})
    if sc.get("stop"):
        proj["status"] = "stopped"
        _save(pdir / "project.json", proj)
        raise SystemExit(f"DỪNG — cần bạn quyết định: {sc.get('stop_reason') or 'sự kiện nhạy cảm, nguồn chưa rõ'}\n"
                         f"(Xem {sp}. Muốn tiếp tục: sửa/thêm nguồn rồi chạy lại với --force.)")
    flags = check(cfg, sc)
    if vinfo:
        rv = sc.get("ref_video") or {}
        flags += ref_similarity(sc, (pdir / "ref" / "transcript.txt").read_text(encoding="utf-8") if (pdir / "ref" / "transcript.txt").exists() else "")
        flags += [f"Video tham khảo nói khác/chưa được xác nhận: {m}" for m in rv.get("mismatch") or []]
    if not stock:  # an toàn: bỏ beat ảnh kho Claude lỡ ghi (giữ ảnh người dùng đính kèm)
        for ln in sc.get("lines") or []:
            if (ln.get("beat") or {}).get("tpl") == "photo" and not (ln["beat"].get("data") or {}).get("user"):
                ln.pop("beat")
    from .hoatcanh import register_from_script

    register_from_script(cfg, sc, name)  # hoạt cảnh Claude tạo mới trong kịch bản → Thư Viện Hoạt Cảnh (chờ duyệt)
    n_src = strip_spoken_sources(sc)
    if n_src:
        print(f"• Bỏ đọc tên nguồn ở {n_src} câu (nguồn hiện chữ nhỏ trên hình)", flush=True)
    flags += attach_user_photos(sc, uphotos)
    flags += find_photos(cfg, sc, 3 if fmt == "ban-tin" else None)
    _save(sp, sc)
    (pdir / "claims.md").write_text(_claims_md(sc, today), encoding="utf-8")
    proj.update({"status": "script_pending", "flags": flags})
    _save(pdir / "project.json", proj)
    n_words = sum(len(ln["text"].split()) for ln in sc.get("lines") or [])
    print(f"✓ {len(sc.get('sources') or [])} nguồn · {len(sc.get('claims') or [])} thông tin · {len(sc.get('lines') or [])} câu ({n_words} chữ)")
    for ln in sc.get("lines") or []:
        print(f"   [{ln.get('part', ''):7}] {ln['text']}")
    for i, e in enumerate(sc.get("ending_options") or []):
        print(f"   câu kết {i + 1}: {e}")
    for f in flags:
        print(f"  ⚠ {f}")
    others = [x for x in dict.fromkeys(also or []) if x and x != lang]
    if others:
        proj["pair"] = {"main": name, "langs": {lang: name, **{x: pair_name(name, x) for x in others}}}
        _save(pdir / "project.json", proj)
        for x in others:
            localize(cfg, name, pair_name(name, x), x, force=force)
    print(f"  DỪNG để duyệt: {pdir / 'claims.md'} + {sp}\n  Xong chạy: anhwoca tintuc approve {name}  rồi  anhwoca tintuc build {name}")
    return sp


# ------------------------------------------------------------------ câu kết: gợi ý / viết lại theo ý người dùng (bước Nguồn & Kịch Bản)
ENDING_PROMPT = """Bạn là biên tập viên tin video ngắn của WocaNews. Kịch bản tin (đã kiểm chứng) ở file {script}. Ngôn ngữ: {lang_name}. Giọng điệu: {tone}.
Câu kết hiện tại (câu cuối video): “{current}”
Người dùng muốn đổi câu kết:
{req}
Viết 3 phương án câu kết (câu đọc cuối video, ≤ 22 chữ, tự nhiên khi đọc, hợp giọng điệu và mạch kịch bản). Có câu kết người dùng
→ GIỮ Ý của họ, chỉ viết lại cho hay; chỉ có ngữ cảnh → dựa vào ngữ cảnh để đề xuất. KHÔNG thêm thông tin/số liệu mới ngoài claims;
chi tiết trong ngữ cảnh mà nguồn không xác nhận → không nói như sự thật. Không chế giễu trẻ vị thành niên/nạn nhân. Không viết chữ "{brand}".
Chỉ ghi file {path} (JSON UTF-8): {{"options": ["phương án 1 (hay nhất)", "phương án 2", "phương án 3"]}}. Không chạy lệnh shell."""


def ending_index(sc: dict) -> int:
    """Chỉ số câu kết = câu cuối của phần close (không có thì câu cuối kịch bản)."""
    lines = sc.get("lines") or []
    return max((i for i, ln in enumerate(lines) if ln.get("part") == "close"), default=len(lines) - 1)


def rewrite_ending(cfg, name: str, ending: str = "", context: str = "") -> list[str]:
    """Claude viết 3 phương án câu kết theo câu/ngữ cảnh người dùng → script.json.ending_draft (người dùng chọn rồi duyệt)."""
    ending, context = (ending or "").strip(), (context or "").strip()
    if not ending and not context:
        raise SystemExit("Nhập câu kết mong muốn (--ending) và/hoặc mô tả ngữ cảnh (--context).")
    pdir = project_dir(cfg, name)
    sp = pdir / "script.json"
    sc, proj = _load(sp), _load(pdir / "project.json", {})
    if not sc or not sc.get("lines"):
        raise SystemExit(f"Chưa có kịch bản cho {name}.")
    out = pdir / "ending.json"
    out.unlink(missing_ok=True)
    req = "\n".join(([f"- Câu kết mong muốn: “{ending[:300]}”"] if ending else []) + ([f"- Ngữ cảnh: “{context[:600]}”"] if context else []))
    prompt = ENDING_PROMPT.format(script=sp.as_posix(), lang_name=LANG_NAME.get(proj.get("lang", "vi"), "tiếng Việt"),
                                  tone=TONE.get(proj.get("tone", "trung-lap"), proj.get("tone")), current=sc["lines"][ending_index(sc)].get("text", ""),
                                  req=req, brand=cfg.brand, path=out.as_posix())
    r = claude_json(prompt, out, "viết lại câu kết", timeout=600, tools=("Read", "Write"))
    if r is None:
        raise SystemExit("Viết lại câu kết cần Claude Code (lệnh claude).")
    opts = [str(x).strip() for x in r.get("options") or [] if str(x).strip()][:3]
    opts = [o for o in opts if cfg.brand.lower() not in o.lower().replace(" ", "")]
    if not opts:
        raise SystemExit("Claude không trả phương án câu kết nào.")
    sc = _load(sp)  # đọc lại (người dùng có thể vừa lưu)
    sc["ending_draft"] = {"ending": ending, "context": context, "options": opts, "at": time.time()}
    _save(sp, sc)
    proj.update({"ending": ending, "context": context})
    if proj.get("status") == "script_approved":
        proj["status"] = "script_pending"
    _save(pdir / "project.json", proj)
    out.unlink(missing_ok=True)
    print("✓ Câu kết gợi ý:")
    for i, o in enumerate(opts):
        print(f"   {i + 1}. {o}")
    print("  Chọn một câu ở bước Nguồn & Kịch Bản rồi duyệt.")
    return opts


# ------------------------------------------------------------------ 2 ngôn ngữ, chung 1 tin
def pair_name(name: str, lang: str) -> str:
    return f"{name}-{lang}"


LOCALIZE_PROMPT = """Bạn là biên tập viên tin video ngắn của WocaNews. File {src} là kịch bản tin ĐÃ tìm nguồn + kiểm chứng ({src_lang}).
Viết bản {lang_name} cho CÙNG tin này vào file {dst} (JSON UTF-8, ĐÚNG khuôn như file nguồn). KHÔNG tìm web, KHÔNG thêm thông tin mới.
- GIỮ NGUYÊN: "sources" (y hệt), "event_date", "stop", "sensitive", "background"; mỗi claim giữ id/sources/certainty, chỉ dịch "text" và "note".
- "lines": ĐÚNG số câu và thứ tự như nguồn (1:1), mỗi câu giữ part, claims, bg, beat.tpl, beat.mode. Viết lại "text" tự nhiên cho người xem nói {lang_name} (không dịch từng chữ, ≤ 22 từ/câu), viết lại card (heading, points, source giữ tên nguồn), chữ trong beat.data (title, label, items, unit, kicker, text, keyword…).
  Beat "photo": GIỮ NGUYÊN toàn bộ data (query, candidates, pick), chỉ dịch caption. "person": giữ name, dịch role.
- SỐ LIỆU: giữ đúng mọi con số như nguồn (viết theo kiểu {lang_name}, vd 2,800); KHÔNG quy đổi tiền tệ, không làm tròn khác đi.
- "quote": nguồn trích dẫn không phải {lang_name} → dịch sát nghĩa, thêm "translated": true; trong câu đọc nói rõ là lời dịch (vd "as quoted by Tuổi Trẻ"). Không bịa trích dẫn.
- Viết bằng {lang_name}: category (1–2 chữ IN HOA), headline, hook (≤ 8 từ), thumb_title (1–3 từ), title (≤ 70 ký tự), description (1–2 câu ngắn ≤ 160 ký tự, không ghi nguồn), hashtags (broad, niche, brand: ["#WocaNews"]), question (câu hỏi mời bình luận = ý câu cuối), thumb_headline (10–18 từ, dạng "NHÃN: ý tin"), uncertain.
- Người xem là quốc tế: thêm ngắn gọn bối cảnh địa danh nếu cần (vd "in northern Vietnam") nhưng không thêm sự kiện.
- "intro" (hook hoạt hình mở đầu, nếu có): giữ nguyên "cut" từng cảnh, chỉ viết lại "caption" bằng {lang_name} (≤ 6 từ). "intro": null giữ null.
- Không viết chữ "{brand}" ở lines, hook, card, thumb_title, intro. Chỉ ghi file {dst}; không chạy lệnh shell."""


def localize(cfg, src_name: str, dst_name: str, lang: str, force: bool = False) -> Path:
    """Bản ngôn ngữ thứ hai của CÙNG tin (cùng nguồn + claims đã kiểm chứng; Claude chỉ viết lại, không tìm web).
    Tạo dự án riêng <tên>-<lang> (người dẫn, giọng của nước đó); ảnh đã chọn ở bản chính dùng chung khi dựng."""
    spdir, ddir = project_dir(cfg, src_name), project_dir(cfg, dst_name)
    sproj, ssc = _load(spdir / "project.json"), _load(spdir / "script.json")
    if not sproj or not ssc:
        raise SystemExit(f"Chưa có kịch bản bản chính {src_name}.")
    ddir.mkdir(parents=True, exist_ok=True)
    dp = ddir / "script.json"
    if force or not dp.exists():
        if dp.exists():
            dp.unlink()
        prompt = LOCALIZE_PROMPT.format(src=(spdir / "script.json").as_posix(), dst=dp.as_posix(), src_lang=LANG_NAME.get(sproj.get("lang"), sproj.get("lang")),
                                        lang_name=LANG_NAME.get(lang, lang), brand=cfg.brand)
        sc = claude_json(prompt, dp, f"viết bản {LANG_NAME.get(lang, lang)} (cùng nguồn, không tìm web)", timeout=900)
        if sc is None:
            raise SystemExit("Bước viết bản ngôn ngữ thứ hai cần Claude Code (lệnh claude).")
    else:
        sc = _load(dp)
    flags = []
    sc["sources"] = ssc.get("sources") or []  # nguồn y hệt bản chính
    sl, dl = ssc.get("lines") or [], sc.get("lines") or []
    if len(sl) != len(dl):
        flags.append(f"Bản {lang} có {len(dl)} câu, bản chính {len(sl)} câu — ảnh đã chọn có thể không khớp câu.")
    for a, b in zip(sl, dl):  # ảnh: giữ đúng ứng viên của bản chính
        if (a.get("beat") or {}).get("tpl") == "photo":
            cap = ((b.get("beat") or {}).get("data") or {}).get("caption")
            b["beat"] = {**a["beat"], "data": {**(a["beat"].get("data") or {}), **({"caption": cap} if cap else {})}}
    flags += check(cfg, sc)
    _save(dp, sc)
    today = dt.date.today().isoformat()
    (ddir / "claims.md").write_text(_claims_md(sc, sproj.get("research_date") or today), encoding="utf-8")
    proj = {**{k: v for k, v in sproj.items() if k not in ("flags", "status", "done", "analyze_secs")},
            "lang": lang, "title": sc.get("title") or sc.get("topic") or dst_name, "topic": sc.get("topic") or dst_name,
            "status": "script_pending", "flags": flags, "created": time.time(), "pair": sproj.get("pair")}
    _save(ddir / "project.json", proj)
    print(f"✓ Bản {LANG_NAME.get(lang, lang)}: project/{dst_name} · {len(dl)} câu")
    for ln in dl:
        print(f"   [{ln.get('part', ''):7}] {ln.get('text', '')}")
    for f in flags:
        print(f"  ⚠ {f}")
    return dp


def _sync_photo_picks(cfg, name: str, proj: dict, sc: dict) -> int:
    """Bản phụ (vd -en) dùng ẢNH ĐÃ CHỌN ở bản chính: chép pick theo thứ tự câu khi cùng danh sách ứng viên."""
    main = (proj.get("pair") or {}).get("main")
    if not main or main == name:
        return 0
    msc = _load(project_dir(cfg, main) / "script.json") or {}
    n = 0
    for a, b in zip(msc.get("lines") or [], sc.get("lines") or []):
        da, db = ((a.get("beat") or {}).get("data") or {}), ((b.get("beat") or {}).get("data") or {})
        if (a.get("beat") or {}).get("tpl") != "photo" or (b.get("beat") or {}).get("tpl") != "photo":
            continue
        ua = [c.get("url") for c in da.get("candidates") or []]
        if ua and ua == [c.get("url") for c in db.get("candidates") or []] and db.get("pick") != da.get("pick"):
            db["pick"] = da.get("pick")
            n += 1
    return n


def approve(cfg, name: str) -> None:
    pdir = project_dir(cfg, name)
    proj = _load(pdir / "project.json")
    if not proj or proj.get("type") != "tin-tuc":
        raise SystemExit(f"Không có dự án tin-tuc {name}.")
    if proj.get("status") == "stopped":
        raise SystemExit("Dự án đang DỪNG vì sự kiện nhạy cảm/nguồn chưa rõ — xem script.json (stop_reason).")
    proj["status"] = "script_approved"
    _save(pdir / "project.json", proj)
    print(f"✓ Đã duyệt claims + kịch bản {name}. Chạy: anhwoca tintuc build {name}")


# ------------------------------------------------------------------ build
def build(cfg, name: str, auto: bool = False, style: str | None = None, only_props: bool = False, fmt: str | None = None) -> Path:
    from .speech import align_words, best_take
    from .thumbs import clean_title, cover_spec, render_thumbs

    t_start = time.time()
    pdir = project_dir(cfg, name)
    proj = _load(pdir / "project.json")
    if not proj or proj.get("type") != "tin-tuc":
        raise SystemExit(f"Chưa có kịch bản: chạy anhwoca tintuc research --name {name} --brief/--link ...")
    if proj.get("status") == "stopped":
        raise SystemExit("DỪNG — sự kiện nhạy cảm/nguồn chưa rõ: cần bạn quyết định (xem script.json → stop_reason).")
    T = cfg.raw["tintuc"]
    sc = _load(pdir / "script.json")
    flags = check(cfg, sc)
    if proj.get("status") != "script_approved":
        if not auto:
            raise SystemExit(f"DỪNG — chưa duyệt: xem project/{name}/claims.md + script.json rồi chạy anhwoca tintuc approve {name}")
        flags.append("Chế độ --auto: claims + kịch bản CHƯA được người dùng duyệt.")
    lang = proj.get("lang", "vi")
    style = style or proj.get("style") or "cutout"
    fmt = fmt or proj.get("format") or "hoat-hinh"
    if fmt not in FORMATS:
        raise SystemExit(f"--format phải là một trong: {', '.join(FORMATS)}")
    if fmt != proj.get("format"):  # đổi phong cách khi dựng → nhớ cho lần sau (giao diện hiện đúng)
        proj["format"] = fmt
        _save(pdir / "project.json", proj)
    bantin = fmt == "ban-tin"
    if _sync_photo_picks(cfg, name, proj, sc):
        _save(pdir / "script.json", sc)
        print(f"• Ảnh: dùng ảnh đã chọn ở bản chính {(proj.get('pair') or {}).get('main')}", flush=True)
    cert = {c["id"]: c.get("certainty") for c in sc.get("claims") or []}
    lines = list(sc.get("lines") or [])
    if auto:  # --auto: bỏ mọi câu dựa trên thông tin chưa kiểm chứng
        dropped = [ln for ln in lines if any(cert.get(c) == "unverified" for c in ln.get("claims") or [])]
        lines = [ln for ln in lines if ln not in dropped]
        if dropped:
            flags.append(f"--auto: bỏ {len(dropped)} câu dựa trên thông tin chưa kiểm chứng: " + " | ".join(ln["text"][:50] for ln in dropped))
    if not lines:
        raise SystemExit("Không còn câu nào để đọc (bước dựng tin).")
    work = pdir / "build" / lang
    pub = work / "public"
    pub.mkdir(parents=True, exist_ok=True)
    out = output_dir(cfg, name, lang)
    out.mkdir(parents=True, exist_ok=True)

    # ---- đọc kịch bản (TTS offline, giọng nam chính của nước)
    cc = cfg.country(lang)
    cfg.raw["_lang"] = cc["lang"]
    cfg.raw["_tts_speed"] = cc.get("tts_speed", 1.0)
    engine = cc.get("tts_engine", "vieneu")
    voice_id = voice_for(cfg, proj, name, lang) or cc["cast"]["lead"]["voice"]
    print(f"• Đọc kịch bản ({ {'kokoro': 'Kokoro', 'piper': 'Piper'}.get(engine, 'VieNeu-TTS') }, offline)...", flush=True)
    A = cfg.audio
    H_ = cfg.raw.get("hook", {})
    news_card = (T.get("cover") or {}).get("layout", "the-tin") == "the-tin"
    # ảnh hook toàn màn hình: Hoạt hình luôn có; Bản tin ảnh có khi dùng ảnh bìa kiểu thẻ tin (bắt buộc mỗi tin 1 ảnh riêng)
    hook_secs = float(H_.get("seconds", 1.8)) if H_.get("enabled", True) and (not bantin or news_card) else 0.0
    # Bản tin ảnh: cảnh mở (nhãn chuyên mục + tiêu đề) đứng yên `tintuc.opening_hold` giây (mặc định 2,5) rồi mới đọc
    op_hold = float(T.get("opening_hold", 2.5)) if bantin else 0.0
    t = hook_secs + (op_hold if bantin else 0.25)
    clips, words = [], []
    # đoạn hoạt hình minh họa chen sau câu nổi bật: giọng DỪNG đúng độ dài đoạn (nhịp chậm lại)
    from .cutscenes import pick as cs_pick
    from .hoatcanh import templates as cs_templates

    CUTSCENES = cs_templates(cfg, name)  # 10 mẫu vẽ sẵn + hoạt cảnh đã giữ + hoạt cảnh tạo trong video này

    CS = T.get("cutscenes") or {}
    cs_map = (cs_pick(lines, int(CS.get("max", 2 if len(lines) <= 14 else 3)), " ".join(str(sc.get(k) or "") for k in ("topic", "title", "hook")), CUTSCENES)
              if CS.get("enabled", True) else {})
    cs_items = []
    # HOOK HOẠT HÌNH MỞ ĐẦU: 5–7 s chuỗi cảnh tóm tắt tin (không lời đọc) ngay sau ảnh hook → rồi mới đọc tin
    from .cutscenes import plan_intro

    IN = T.get("intro") or {}
    intro = plan_intro(sc, lines, CUTSCENES, IN,  # BẮT BUỘC mọi video (không phụ thuộc tintuc.cutscenes.enabled)
                       " ".join(str(sc.get(k) or "") for k in ("topic", "title", "hook")), cfg.brand)
    if intro:
        t = hook_secs
        for k_, s_ in enumerate(intro):
            cs_items.append({"tpl": s_["tpl"], "t0": t, "secs": s_["secs"], "line": -1 - k_, "rate": s_["rate"], "caption": s_["caption"],
                             "intro": {"i": k_, "n": len(intro)}})
            t += s_["secs"]
        t += op_hold if bantin else 0.35
        used = {s_["tpl"] for s_ in intro}
        cs_map = {i: k for i, k in cs_map.items() if k not in used}  # không chiếu lại cảnh đã có ở đoạn mở đầu
        print(f"• Hook hoạt hình mở đầu ({sum(s_['secs'] for s_ in intro):.1f}s): " + " → ".join(
            s_["tpl"] + (f" “{s_['caption']}”" if s_["caption"] else "") for s_ in intro), flush=True)
    if cs_map:
        print("• Đoạn hoạt hình minh họa: " + ", ".join(f"câu {i + 1} → {k}" for i, k in cs_map.items()), flush=True)
    for i, ln in enumerate(lines):
        wav = best_take(cfg, ln["text"], voice_id, pdir / "tts_cache", engine=engine, lang=cc["lang"])
        a = media.load_wav(wav)
        nz = np.where(np.abs(a) > 0.008)[0]
        if len(nz):
            a = a[max(0, nz[0] - 600) : nz[-1] + 1200]
        clip = media.save_wav(work / "lines" / f"l{i:02d}.wav", a)
        print(f"  l{i:02d} {len(a) / SR:.1f}s {ln['text'][:50]}", flush=True)
        clips.append({"start": t, "audio": a, "line": ln, "wav": clip})
        t += len(a) / SR + T["line_gap"]
        if i in cs_map:
            secs = float(CUTSCENES[cs_map[i]]["secs"])
            cs_items.append({"tpl": cs_map[i], "t0": t, "secs": secs, "line": i})
            t += secs + 0.3
    from .overlay import end_hold, hold_last_group

    hold = end_hold(cfg)
    total = t + 0.8 + hold  # + khoảng dừng cuối cho người xem đọc câu chốt
    print("• Căn mốc chữ (phụ đề theo từng chữ)...", flush=True)
    for c in clips:
        ws, _ = align_words(cfg, c["wav"], c["line"]["text"], c["start"])
        c["words"] = ws
        c["w0"], c["w1"] = len(words), len(words) + len(ws) - 1  # chỉ số chữ đầu/cuối của câu (cho đồ họa)
        words += ws
    nframes = int(np.ceil(total * FPS))
    f_ = lambda x: int(round(x * FPS))  # noqa: E731

    # ---- cảnh: mỗi câu một thẻ thông tin
    mood = {"hook": ("shocked", "point"), "what": ("neutral", "talk"), "why": ("neutral", "point"), "unclear": ("confused", "shrug"), "close": ("happy", "wave")}
    if proj.get("tone") == "hai-nhe":
        mood.update({"hook": ("smug", "point"), "close": ("happy", "arms_up")})
    elif proj.get("tone") == "sieu-hai":
        mood.update({"hook": ("shocked", "arms_up"), "what": ("smug", "talk"), "close": ("happy", "arms_up")})
    # bối cảnh theo CHỦ ĐỀ tin: Claude ghi "background" trong script.json; chưa có thì đoán theo từ khóa; mặc định trường quay
    from .settings import guess_theme

    theme = sc.get("background") if sc.get("background") in THEMES else (T.get("setting") if T.get("setting") in THEMES else None)
    if not theme:
        theme = guess_theme(" ".join([str(proj.get("topic") or name), str(sc.get("hook") or ""), str(sc.get("title") or "")]
                                     + [c["line"].get("text", "") for c in clips]))
    print(f"• Bối cảnh theo chủ đề: {theme}", flush=True)
    from . import boicanh

    boicanh.extend_settings(cfg)
    boicanh.register_new_scenes(cfg, sc, name, "tin-tuc")  # bối cảnh Claude vẽ mới → Thư Viện Bối Cảnh
    from .overlay import register_new_art

    new_art = register_new_art(cfg, sc, name, "tin-tuc")  # hình Claude vẽ mới → Thư Viện Hình
    ok_st = sticker_names(cfg, new_art)
    scenes = []
    for k, c in enumerate(clips):
        card = c["line"].get("card") or {}
        emo, act = mood.get(c["line"].get("part"), ("neutral", "talk"))
        # mở + kết ở trường quay (màn hình lớn hiện ảnh/hình của tin), giữa tin ở bối cảnh chủ đề
        # bối cảnh THEO TỪNG CÂU: Claude ghi line.bg; thiếu thì đoán theo chính câu đó (mở/kết mặc định ở trường quay)
        from .settings import clean_bg

        dflt = "news_studio" if c["line"].get("part") in ("hook", "close") else theme
        bgx = clean_bg(c["line"].get("bg"), dflt, "" if c["line"].get("bg") is None and dflt == "news_studio" else c["line"].get("text", ""), name,
                       context=str(proj.get("topic") or "") + " " + str(sc.get("topic") or ""))
        setting = bgx["setting"]
        from .settings import visual_props

        props_k = visual_props(c["line"].get("text", ""), c["line"].get("visual"), set(ok_st), card.get("sticker"))
        scenes.append({"start": 0 if k == 0 else f_(c["start"] - 0.1), "end": 0, "setting": setting, "fx": bgx["fx"], "tod": bgx["tod"], "emotion": emo, "action": act,
                       "props": props_k,
                       "card": {"heading": card.get("heading") or "", "points": (card.get("points") or [])[:3],
                                "sticker": card.get("sticker") if card.get("sticker") in ok_st else None, "source": card.get("source")}
                       if card.get("heading") else None})
    for a_, b_ in zip(scenes, scenes[1:]):
        a_["end"] = b_["start"]
    scenes[-1]["end"] = nframes
    S = T["subtitle"]
    groups = group_words(words, S["min_words"], S["max_words"], S["max_chars"])
    gframes = groups_to_frames(groups, FPS, 0.0)
    hold_last_group(gframes, nframes)
    # phụ đề HIỂN THỊ bỏ dấu phẩy (giữ số thập phân 1,5); lời đọc/kịch bản vẫn giữ dấu phẩy để ngắt nhịp giọng
    for g in gframes:
        for w in g["words"]:
            w["w"] = sub_text(w["w"])

    # ---- âm thanh
    print("• Trộn giọng + nhạc nền nhẹ (ducking), chuẩn hóa -14 LUFS...", flush=True)
    mix = np.zeros(int(total * SR) + SR, dtype=np.float32)
    for c in clips:
        i0 = int(c["start"] * SR)
        mix[i0 : i0 + len(c["audio"])] += c["audio"][: len(mix) - i0]
    mix = mix[: int(nframes / FPS * SR)]
    M = T["music"]
    track, under = None, None
    if M.get("enabled"):
        track = pick_track(cfg, M["moods"], name)
        if track:
            mm, under = duck_music(cfg, mix, track, work, M["duck_db"], M["pause_db"], SR)
            mix = mix + mm[: len(mix)]
    # ---- đồ họa chuyển động + ảnh thật đã duyệt (giai đoạn B)
    MG = {**(cfg.raw.get("quaythat", {}).get("motion") or {}), **(T.get("motion") or {})}
    raw_beats, photo_used = [], []
    for k, c in enumerate(clips):
        bt = c["line"].get("beat")
        if not isinstance(bt, dict) or c["w1"] < c["w0"]:
            continue
        data = dict(bt.get("data") or {})
        if bt.get("tpl") == "photo":
            got = use_photo(cfg, pdir, pub, sc, c["line"], auto)
            if not got:
                continue
            data.update(got)
            photo_used.append(got["_meta"])
            data.pop("_meta", None)
            if bantin:  # ảnh = nền khung hình của câu, không phải đồ họa
                c["photo"] = {"image": data["image"], "credit": data.get("credit"), "caption": data.get("caption", "")}
                continue
        raw_beats.append({"from": c["w0"], "to": c["w1"], "tpl": bt.get("tpl"), "mode": bt.get("mode"), "data": data})
    from .motion import mix_beat_sfx, plan_beats

    if bantin:  # tiếng vút ở mỗi lần đổi khung hình
        _shot_whoosh(cfg, mix, clips, MG)
    beats, _full_iv, bflags = plan_beats(raw_beats, words, MG, total, f_, f_(hook_secs), None, pub, W, H, panel_y=H * 0.2, video=False)
    from .overlay import hold_last_beat

    hold_last_beat(beats, nframes, FPS)  # giữ màn chốt cuối (vd cta Bình luận) suốt khoảng dừng cuối
    flags += bflags
    if beats and MG.get("sfx", True):
        mix_beat_sfx(cfg, mix, beats, MG, work)
    if cs_items:
        from .cutscenes import mix_sfx as cs_sfx

        cs_sfx(cfg, mix, cs_items, work, SR, float(CS.get("sfx_gain_db", -10)), CUTSCENES)
    media.save_wav(work / "mix_raw.wav", mix)
    media.loudnorm_2pass(work / "mix_raw.wav", pub / "mix.wav", A["target_lufs"], -1.5)
    # khẩu hình chỉ theo GIỌNG (không theo nhạc)
    voice_only = np.zeros(len(mix), dtype=np.float32)
    for c in clips:
        i0 = int(c["start"] * SR)
        voice_only[i0 : i0 + len(c["audio"])] += c["audio"][: len(voice_only) - i0]
    env = media.envelope(voice_only, SR, FPS)
    mouth = np.zeros(nframes + 1, dtype=np.float32)
    mouth[: min(len(env), len(mouth))] = env[: len(mouth)]

    # ---- người dẫn = nam chính (áo có chữ thương hiệu), dấu ngày, thẻ nguồn cuối video
    lc = cc["cast"]["lead"]
    host = {"id": "lead", "role": "lead", "gender": "male", "skin": lc["skin"], "hair": lc["hair"], "hair_color": lc["hair_color"],
            "shirt": lc["shirt"], "pants": lc["pants"], "accessory": lc.get("accessory", "none"), "stripes": lc.get("stripes"), "age": "adult"}
    d = dt.date.fromisoformat(proj.get("research_date") or dt.date.today().isoformat())
    stamp = f"Cập nhật {d.day:02d}/{d.month:02d}/{d.year}" if lang == "vi" else f"Updated {d.strftime('%b')} {d.day}, {d.year}"
    src_names = list(dict.fromkeys(str(s["name"]).strip() for s in sc.get("sources") or [] if str(s.get("name") or "").strip()))  # mọi nguồn, bỏ trùng
    close_start = next((c["start"] for c in clips if c["line"].get("part") == "close"), clips[-1]["start"])
    sources = {"start": f_(close_start), "title": "Nguồn" if lang == "vi" else "Sources", "names": src_names} if src_names else None
    hook_text = str(sc.get("hook") or "").strip()
    if cfg.brand.lower() in hook_text.lower().replace(" ", ""):
        raise SystemExit(f"DỪNG — hook chứa chữ '{cfg.brand}'.")
    h0 = clips[0]["start"] - 0.1 if intro else hook_secs  # có hook hoạt hình → chữ hook hiện khi người dẫn bắt đầu đọc
    hook = {"text": hook_text, "start": f_(h0), "end": f_(h0 + 3), "y": round(H * 0.40), "size": 80} if hook_text else None
    font_src = cfg.path("fonts_dir") / S["font"]
    shutil.copy2(font_src, pub / font_src.name)
    thumb_title = clean_title(sc.get("thumb_title") or hook_text or name, cfg.brand)
    cover = cover_spec(title=thumb_title, tone=H_.get("tones", {}).get("tintuc", "comic"), style=style, lead=host, emotion="shocked",
                       action="point", title_font=font_src.name, brand=cfg.brand)
    # ảnh bìa/hook bớt trống: nền theo chủ đề + ảnh minh họa thật (nếu đã chọn) + 1–2 hình dán đúng ý tin
    card_st = list(dict.fromkeys(s["card"]["sticker"] for s in scenes if s.get("card") and s["card"].get("sticker")))
    first_photo = next((b["data"] for b in beats if b.get("tpl") == "photo" and (b.get("data") or {}).get("image")), None)
    if not first_photo and bantin:
        first_photo = next((c["photo"] for c in clips if c.get("photo")), None)
    # ẢNH HOOK: ảnh 1 người dùng đính kèm; không có thì ảnh có giấy phép đầu tiên đã chọn → ảnh thật làm NỀN hook + thumbnail (Woca nhỏ lại)
    hook_photo = user_hook_photo(cfg, proj, name, pub) or first_photo
    cover.update({"scene": theme, "stickers": card_st[:1] if hook_photo else (card_st[:2] or ["exclaim"]),
                  "photoBg": {"image": hook_photo["image"], "credit": hook_photo.get("credit")} if hook_photo else None, "photoCard": None})
    if news_card:  # ảnh bìa/hook kiểu THẺ TIN: ảnh của tin (thật, không có thì VẼ BẰNG CODE riêng cho tin này) + thẻ tiêu đề 2 màu
        from .cutscenes import peak_frame
        from .thumbs import split_headline

        src_cut = next((c_ for c_ in cs_items if c_.get("intro") and c_["intro"]["i"] == (1 if c_["intro"]["n"] >= 3 else 0)), None) \
            or next((c_ for c_ in cs_items), None)
        head_txt = str(sc.get("thumb_headline") or sc.get("headline") or sc.get("title") or hook_text or name)
        if cfg.brand.lower() in head_txt.lower().replace(" ", ""):
            head_txt = re.sub(re.escape(cfg.brand), "", head_txt, flags=re.I)
        lead_t, rest_t = split_headline(head_txt)
        label = str(sc.get("category") or ("TIN NÓNG" if lang == "vi" else "NEWS")).upper()[:18]
        cover["news"] = {
            "card": {"label": label, "lead": lead_t, "rest": rest_t},
            "photo": {"image": hook_photo["image"], "credit": hook_photo.get("credit")} if hook_photo else None,
            "drawn": ({"tpl": src_cut["tpl"], "f": peak_frame(src_cut["tpl"], CUTSCENES), "spec": CUTSCENES[src_cut["tpl"]].get("spec")}
                      if src_cut and not hook_photo else None),
            "scene": theme, "stickers": (card_st or [s_ for sc_ in scenes for s_ in (sc_.get("props") or [])] or ["exclaim"])[:2], "seed": name,
        }
        print(f"• Ảnh bìa thẻ tin: {'ảnh thật' if hook_photo else ('vẽ từ hoạt cảnh ' + src_cut['tpl']) if src_cut else 'vẽ bối cảnh ' + str(theme)}"
              f" · “{lead_t} {rest_t}”", flush=True)
    if bantin and hook_photo and not clips[0].get("photo"):  # bản tin ảnh: cảnh mở dùng ảnh hook làm nền
        clips[0]["photo"] = {"image": hook_photo["image"], "credit": hook_photo.get("credit"), "caption": ""}
    screen = {"image": first_photo["image"], "credit": first_photo.get("credit")} if first_photo else {"sticker": (card_st or ["exclaim"])[0]}
    from .overlay import pick_brand

    props = {"fps": FPS, "width": W, "height": H, "durationInFrames": nframes, "style": style, "motionStep": MOTION[style], "audio": "mix.wav",
             "font": font_src.name, "rtl": lang == "ar", "visual": "mix", "palette": cc["background_palette"], "locale": lang, "host": host,
             "brandText": cfg.brand, "mouth": [round(float(x), 2) for x in mouth], "scenes": scenes, "groups": gframes, "subY": round(H * 0.50),
             "subSize": S["size"], "emphasis": [], "hook": hook, "safeZone": cfg.subtitle["safe_zone"], "cover": cover if hook_secs else None,
             "hookFrames": f_(hook_secs), "dateStamp": stamp, "sources": sources,
             "sourceLabel": "Nguồn" if lang == "vi" else "Source", "beats": beats, "brand": pick_brand(MG, name), "screen": screen, "seed": name,
             "cutscenes": [{"start": f_(c_["t0"]), "end": f_(c_["t0"] + c_["secs"]), "tpl": c_["tpl"], "seed": c_["line"], "spec": CUTSCENES[c_["tpl"]].get("spec"),
                            **({"rate": c_["rate"], "caption": c_["caption"] or None, "intro": c_["intro"]} if c_.get("intro") else {})} for c_ in cs_items],
             "cutLabel": "Minh họa" if lang == "vi" else "Illustration"}
    if bantin:
        props = bantin_props(cfg, props, sc, proj, clips, scenes, f_, nframes, lang, src_names, d)
    from .overlay import attach_editor, attach_library

    attach_library(cfg, props, cover, new_art)
    boicanh.attach(cfg, props)
    attach_editor(cfg, props, work, pub)
    _save(work / "props.json", props)
    if only_props:
        print(f"✓ props: {work / 'props.json'}")
        return work / "props.json"

    print(f"• Render Remotion ({nframes} khung, {nframes / FPS:.1f}s)...", flush=True)
    final = out / "final.mp4"
    R = cfg.render
    cmd = ["npx.cmd", "remotion", "render", "src/index.ts", COMPOSITION[fmt], str(final), f"--props={work / 'props.json'}", f"--public-dir={pub}",
           "--codec=h264", f"--crf={R['crf']}", "--audio-codec=aac", "--audio-bitrate=192k", "--log=info"]
    if subprocess.run(cmd, cwd=STUDIO).returncode != 0:
        raise SystemExit(f"Render lỗi (bước Remotion {COMPOSITION[fmt]}).")
    print("• Thumbnail + ảnh bìa...", flush=True)
    try:
        thumbs = [x.name for x in render_thumbs(cover, pub, out, work)]
    except RuntimeError as e:
        thumbs = []
        flags.append(str(e))

    # ---- đầu ra
    cues = [{"t0": g[0]["start"], "t1": g[-1]["end"], "lines": [sub_text(" ".join(w["w"] for w in g))]} for g in groups]
    (out / "subtitles.srt").write_text(to_srt(cues), encoding="utf-8")
    _save(out / "script.json", {**{k: v for k, v in sc.items() if not k.startswith("_")}, "lines_used": [
        {**c["line"], "start": round(c["start"], 2), "end": round(c["start"] + len(c["audio"]) / SR, 2)} for c in clips], "date_stamp": stamp})
    (pdir / "claims.md").write_text(_claims_md(sc, proj.get("research_date") or ""), encoding="utf-8")  # theo bản đã duyệt/sửa
    shutil.copy2(pdir / "claims.md", out / "claims.md")
    tags = sc.get("hashtags") or {}
    src_line = "Nguồn: " + "; ".join(f"{s['name']} ({s.get('url', '')})" for s in sc.get("sources") or [])
    (out / "seo.txt").write_text(
        f"HOOK (3 giây đầu):\n{hook_text}\n\nTIÊU ĐỀ:\n{sc.get('title', '')}\n\nMÔ TẢ:\n{sc.get('description', '')}\n{src_line}\n\n"
        f"CÂU HỎI BÌNH LUẬN:\n{sc.get('question', '')}\n\n"
        f"HASHTAG:\n- Rộng: {' '.join(tags.get('broad', []))}\n- Ngách: {' '.join(tags.get('niche', []))}\n- Thương hiệu: {' '.join(tags.get('brand', []))}\n",
        encoding="utf-8")
    from .seojson import write as write_seojson

    write_seojson(out, skill="tin-tuc", lang=lang, hook=hook_text, title=sc.get("title", ""), description=sc.get("description", ""),
                  hashtags=tags, thumb_title=thumb_title, extra={"question": sc.get("question", ""), "dateStamp": stamp,
                  "sources": [{"name": s["name"], "url": s.get("url", ""), "date": s.get("date", "")} for s in sc.get("sources") or []]})
    loud = media.measure_lufs(final)
    if not checks.loudness_report(loud, A["target_lufs"]).get("ok", True):
        flags.append(f"Âm lượng {loud.get('lufs')} LUFS lệch mục tiêu.")
    dur = nframes / FPS
    if proj["duration"] and abs(dur - proj["duration"]) > proj["duration"] * 0.2:
        flags.append(f"Video dài {dur:.0f}s, lệch thời lượng yêu cầu {proj['duration']}s hơn 20%.")
    flags += [f"Claude ghi chưa chắc: {u}" for u in sc.get("uncertain") or []]
    n_cert = {k: sum(1 for c in sc.get("claims") or [] if c.get("certainty") == k) for k in CERT_VI}
    rep = [
        f"# Báo cáo — tin tức “{sc.get('topic', name)}”", "",
        f"- Skill: video-tin-tuc-su-kien · phong cách tin: {FORMATS[fmt]} · giọng điệu {proj.get('tone')} · style {style} · ngôn ngữ {lang} · yêu cầu {(str(proj['duration']) + 's') if proj['duration'] else 'tự động'} → thực tế {dur:.1f}s",
        f"- Đầu vào: {', '.join(proj.get('links') or []) or '(không có link)'} · mô tả: {proj.get('brief') or '—'}"
        + (f" · video tham khảo: {Path(proj['ref_video']['path']).name} ({proj['ref_video']['duration']:.0f}s; sự kiện: {(sc.get('ref_video') or {}).get('event', '?')}; nguồn video: {(sc.get('ref_video') or {}).get('origin') or 'không rõ'}) — chỉ là đầu mối, KHÔNG tính là nguồn, kịch bản viết lại bằng lời của mình" if proj.get("ref_video") else ""),
        *([f"- Cùng tin, {len((proj.get('pair') or {}).get('langs') or {})} ngôn ngữ: " + ", ".join(f"{k} → project/{v}" for k, v in ((proj.get('pair') or {}).get('langs') or {}).items())
           + (" (bản này viết lại từ nguồn + claims của bản chính, không tìm web lại)" if (proj.get('pair') or {}).get('main') != name else "")] if proj.get("pair") else []),
        *([f"- Hook hoạt hình mở đầu: " + " → ".join(f"{s_['tpl']}" + (f" “{s_['caption']}”" if s_['caption'] else "") for s_ in intro)
           + f" ({sum(s_['secs'] for s_ in intro):.1f}s, không lời đọc)"] if intro else []),
        f"- Tìm nguồn ngày {proj.get('research_date')} (CẦN MẠNG: Claude Code WebSearch/WebFetch) · thời gian dựng {time.time() - t_start:.0f}s", "",
        "## Nguồn tin", "",
    ] + [f"- {s['name']} — {s.get('title', '')} ({s.get('date', '?')}) {s.get('url', '')}" for s in sc.get("sources") or []] + [
        "", f"- Thông tin: {n_cert['verified']} đã kiểm chứng · {n_cert['likely']} khá chắc · {n_cert['unverified']} chưa kiểm chứng (xem claims.md)",
        f"- Trích dẫn: {('“' + sc['quote']['text'] + '”') if sc.get('quote') else 'không có'}", "",
        "## Nguồn và giấy phép (hình, tiếng)", "",
    ] + ([f"- Ảnh: “{m.get('title', '')}” — {m.get('creator', '')} · {m.get('src')} · {m.get('license')} · {m.get('page', '')}" for m in photo_used]
         or ["- Ảnh thật: không dùng"]) + [
        f"- Giọng đọc: { {'kokoro': 'Kokoro-82M (Apache-2.0)', 'piper': 'Piper (GPL-3.0; dữ liệu giọng chưa rõ)'}.get(engine, 'VieNeu-TTS v3 Turbo') }, offline",
        f"- Nhạc: {('FreePD — `' + str(track.relative_to(cfg.path('music_dir'))) + '` (CC0 1.0)') if track else 'không dùng'}",
        f"- Font: {S['font'].split('/')[0]} (SIL OFL 1.1)",
        ("- Bản tin ảnh: khung hình = ảnh có giấy phép đã chọn (ghi nguồn trên hình) hoặc bối cảnh vẽ bằng code; người dẫn Woca (vẽ bằng code) ở nửa dưới; thanh tên chỉ là chữ; KHÔNG chân dung người thật, không ảnh AI, không ảnh trong bài báo"
         if bantin else "- Người dẫn (nam chính), thẻ thông tin, sticker: vẽ bằng code; KHÔNG có chân dung người thật, không ảnh AI, không ảnh tải từ web"),
        f"- Thumbnail: {', '.join(thumbs) or 'lỗi'} — tiêu đề “{thumb_title}”", "",
        "## Cờ cần xem", ""]
    rep += [f"- ⚠ {f}" for f in flags] or ["- (không có)"]
    try:  # kiểm tra an toàn khi đăng (YouTube/Facebook/TikTok)
        from .safety import assess, report_md

        safe = assess(cfg, name, lang)
        _save(out / "safety.json", safe)
        rep += [""] + report_md(safe)
        with open(out / "seo.txt", "a", encoding="utf-8") as fh:
            fh.write("\nAN TOÀN KHI ĐĂNG: " + " · ".join(f"{v['label']} {v['level_vi']}" for v in safe["platforms"].values())
                     + "".join(f"\n- {it['title']}: {it['fix'] or it['detail']}" for it in safe["items"] if it["level"] != "ok") + "\n")
        print(f"• An toàn khi đăng: {safe['level_vi']} (" + ", ".join(f"{v['label']} {v['level_vi']}" for v in safe["platforms"].values()) + ")", flush=True)
    except Exception as e:  # noqa: BLE001
        flags.append(f"Không chấm được an toàn khi đăng: {e}")
    from .claude_acct import video_usage

    vu = video_usage(cfg, name)  # mức dùng Claude của tin này (research + bản ngôn ngữ khác + viết lại câu kết)
    if vu:
        _save(out / "usage.json", vu)
        rep += ["", "## Mức dùng Claude", "",
                f"- Cả tin: {vu['calls']} lần gọi · ~{vu['tokens']:,} token · khoảng {vu['pct5h']}% khung 5 giờ ({vu['pct7d']}% khung 7 ngày) cho {vu['videos']} video",
                f"- Mỗi video ≈ {vu['pct5hPerVideo']}% khung 5 giờ → 100% khung 5 giờ làm được khoảng {vu['videosPer5h'] or '—'} video như vậy",
                "- Theo bước: " + ", ".join(f"{k} {v}%" for k, v in vu["bySteps"].items()),
                f"- _{vu['note']}_"]
        print(f"• Mức dùng Claude: ~{vu['pct5hPerVideo']}% khung 5 giờ/video → ~{vu['videosPer5h'] or '?'} video / 100% khung 5 giờ", flush=True)
    rep += ["", "## Tự kiểm", "",
            f"- Âm lượng: {loud.get('lufs')} LUFS, true peak {loud.get('true_peak')} dBTP (mục tiêu {A['target_lufs']}) · nhạc thấp hơn giọng {under if under is not None else '—'} dB",
            f"- Dấu ngày: {stamp} · thẻ nguồn cuối video: {', '.join(src_names)}",
            f"- Chữ “{cfg.brand}”: chỉ trên áo người dẫn (nam chính)", "",
            "## Kịch bản", "", "| Phần | Câu | Thông tin |", "|---|---|---|"]
    rep += [f"| {c['line'].get('part')} | {c['line']['text']} | {', '.join(f'{x} ({cert.get(x)})' for x in c['line'].get('claims') or [])} |" for c in clips]
    (out / "report.md").write_text("\n".join(rep), encoding="utf-8")
    proj["done"] = time.time()
    if auto and proj.get("status") != "script_approved":  # chạy tự động xong: đã xuất nhưng kịch bản chưa được duyệt tay
        proj["status"] = "auto_done"
    _save(pdir / "project.json", proj)
    print(f"✓ Xong: {final}\n  Báo cáo: {out / 'report.md'}" + (f"  ({len(flags)} cờ)" if flags else ""))
    return final


# ------------------------------------------------------------------ phong cách "Bản tin ảnh"
def _shot_whoosh(cfg, mix: np.ndarray, clips: list[dict], MG: dict) -> None:
    """Tiếng vút nhẹ (Kenney CC0) ở mỗi lần đổi khung hình — nhịp bản tin."""
    f = (MG.get("sfx_files") or {}).get("whoosh_in")
    if not f or not MG.get("sfx", True):
        return
    src = cfg.path("sfx_dir") / f
    if not src.exists():
        return
    tmp = project_dir(cfg, "_tmp_sfx")
    tmp.mkdir(parents=True, exist_ok=True)
    a = media.load_wav(media.extract_audio(src, tmp / "whoosh.wav", SR)) * (10 ** (float(MG.get("sfx_gain_db", -16)) / 20))
    for c in clips[1:]:
        i0 = max(0, int((c["start"] - 0.18) * SR))
        j = min(len(mix), i0 + len(a))
        if j > i0:
            mix[i0:j] += a[: j - i0]


def bantin_props(cfg, base: dict, sc: dict, proj: dict, clips: list[dict], scenes: list[dict], f_, nframes: int, lang: str,
                 src_names: list[str], d) -> dict:
    """Props cho composition BanTin: mỗi câu một khung hình (ảnh đã chọn → nền mờ + phóng chậm; câu không có ảnh dùng lại ảnh
    gần nhất tối đa 2 câu, rồi tới bối cảnh vẽ bằng code), cảnh mở bản tin, thanh tên, cảnh kết câu hỏi."""
    shots, last, reuse = [], None, 0
    for k, c in enumerate(clips):
        ph = c.get("photo")
        if ph:
            last, reuse = ph, 0
        elif last and reuse < 2:
            ph, reuse = last, reuse + 1
        sc_k = scenes[k]
        card = c["line"].get("card") or {}
        shots.append({"start": 0 if k == 0 else f_(c["start"] - 0.12), "end": 0, "image": ph["image"] if ph else None,
                      "credit": (re.sub(r"^Ảnh:", "Photo:", ph.get("credit") or "") if lang != "vi" else ph.get("credit")) if ph else None, "kb": k % 4, "setting": sc_k["setting"], "fx": sc_k.get("fx"),
                      "tod": sc_k.get("tod"), "source": card.get("source"), "emotion": sc_k.get("emotion"), "action": sc_k.get("action"),
                      "props": [] if ph else (sc_k.get("props") or [])})
    for a_, b_ in zip(shots, shots[1:]):
        a_["end"] = b_["start"]
    shots[-1]["end"] = nframes
    lower = []
    for c in clips:
        per = c["line"].get("person") or {}
        if str(per.get("name") or "").strip():
            lower.append({"start": f_(c["start"] + 0.2), "end": f_(c["start"] + len(c["audio"]) / SR + 0.3),
                          "name": str(per["name"]).strip()[:40], "role": str(per.get("role") or "").strip()[:48]})
    category = str(sc.get("category") or ("TIN TỨC" if lang == "vi" else "NEWS")).upper()[:18]
    headline = str(sc.get("headline") or sc.get("hook") or sc.get("topic") or "").strip()
    date = f"{d.day:02d}/{d.month:02d}/{d.year}" if lang == "vi" else f"{d.strftime('%b')} {d.day}, {d.year}"
    first_src = (sc.get("sources") or [{}])[0].get("name", "")
    hold = float((cfg.raw.get("tintuc") or {}).get("opening_hold", 2.5))
    op0 = max(0.0, clips[0]["start"] - hold)  # cảnh mở bản tin hiện ngay sau hook hoạt hình, đứng yên `hold` giây rồi mới đọc
    opening = {"start": f_(op0), "end": min(nframes, f_(op0 + hold + 1.2)), "category": category, "headline": headline,
               "source": (("Nguồn: " if lang == "vi" else "Source: ") + first_src + " · " + date) if first_src else date}
    close = clips[-1]  # cảnh kết chỉ hiện ở CÂU CUỐI (câu hỏi), các câu close trước vẫn ở khung hình thường
    question = str(sc.get("question") or close["line"].get("text") or "").strip()
    ending = {"start": f_(close["start"] - 0.1), "end": nframes, "question": question, "category": category,
              "title": str(sc.get("topic") or headline)[:80],
              "sources": list(dict.fromkeys(re.sub(r"\s*\(.*?\)", "", n).strip() for n in src_names)),  # tên gọn, bỏ ghi chú trong ngoặc
              "sourcesLabel": "Nguồn" if lang == "vi" else "Sources"}
    out = {k: base[k] for k in ("fps", "width", "height", "durationInFrames", "style", "audio", "font", "locale", "palette", "groups",
                                "safeZone", "beats", "seed", "host", "mouth", "brandText", "motionStep", "cutscenes", "cutLabel", "cover", "hookFrames")}
    out.update({"shots": shots, "lower": lower, "opening": opening, "ending": ending, "subY": round(base["height"] * 0.635),
                "subSize": 58, "brand": {"bg": "#101318", "ink": "#F4F5F7", "accent": "#FF6A1F", "hi": "#FFC23D", "muted": "#9AA1AB",
                                         "card": "#1C2027", "dark": "#0A0B0D"}, "creditLabel": "Ảnh" if lang == "vi" else "Photo",
                "sourceLabel": "Nguồn" if lang == "vi" else "Source"})
    return out


def localize_existing(cfg, name: str, lang: str, force: bool = False) -> Path:
    """Thêm bản ngôn ngữ khác cho tin đã có: ghi cặp vào project.json bản chính rồi viết bản mới."""
    pdir = project_dir(cfg, name)
    proj = _load(pdir / "project.json")
    if not proj or proj.get("type") != "tin-tuc":
        raise SystemExit(f"Không có dự án tin-tuc {name}.")
    main = (proj.get("pair") or {}).get("main") or name
    if main != name:
        raise SystemExit(f"{name} là bản phụ của {main} — chạy lệnh với bản chính.")
    if lang == proj.get("lang"):
        raise SystemExit(f"Dự án {name} đã là {lang}.")
    pair = proj.get("pair") or {"main": name, "langs": {proj.get("lang", "vi"): name}}
    pair["langs"][lang] = pair_name(name, lang)
    proj["pair"] = pair
    _save(pdir / "project.json", proj)
    for other in pair["langs"].values():  # cập nhật cặp ở các bản phụ đã có
        op = project_dir(cfg, other) / "project.json"
        if other != name and op.exists():
            o = _load(op)
            o["pair"] = pair
            _save(op, o)
    return localize(cfg, name, pair_name(name, lang), lang, force=force)
