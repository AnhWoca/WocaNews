import re
"""Danh sách bối cảnh vẽ sẵn — phải khớp studio/src/components/Background.tsx (SETTINGS)."""
SETTINGS = ["stairwell", "living_room", "cafe", "office", "street", "kitchen",
            # bối cảnh theo chủ đề (studio/src/components/Themes.tsx)
            "news_studio", "night_sky", "city", "nature", "beach", "classroom", "hospital", "finance", "stadium", "tech",
            # bổ sung 2026-11-14 (bám sát kịch bản)
            "house", "river", "mountain", "forest", "forest_fire", "farm", "village", "market", "park", "road", "airport",
            "factory", "underwater", "desert", "snow_land", "construction", "flood"]
THEMES = SETTINGS[6:]
# + 54 bối cảnh dạng công thức (studio/src/components/scenes.json: bình minh, hoàng hôn, trăng lên/lặn, đêm, thiên nhiên, đô thị, trong nhà…)
try:
    import json as _json
    from pathlib import Path as _P

    _SPEC = _json.loads((_P(__file__).resolve().parent.parent / "studio" / "src" / "components" / "scenes.json").read_text(encoding="utf-8"))
except Exception:  # noqa: BLE001
    _SPEC = {}
SCENE_SPECS_VI = {k: v.get("vi", "") for k, v in _SPEC.items()}
SETTINGS += [k for k in _SPEC if k not in SETTINGS]
THEMES += [k for k in _SPEC if k not in THEMES]
# hiệu ứng thời tiết/không khí (studio/src/components/Weather.tsx) + thời điểm trong ngày (phủ màu bối cảnh ngoài trời)
FX = ["none", "rain", "storm", "snow", "wind", "fire", "smoke", "sun", "fog", "leaves"]
TOD = ["day", "morning", "sunset", "night"]
SETTING_HINT = ("stairwell=cầu thang chung cư, living_room=phòng khách, cafe=quán cà phê, office=văn phòng, street=phố, kitchen=bếp, "
                "news_studio=trường quay tin, night_sky=trời đêm/vũ trụ, city=thành phố, nature=thiên nhiên chung, beach=biển, classroom=lớp học, "
                "hospital=bệnh viện, finance=tài chính/chứng khoán, stadium=sân vận động, tech=công nghệ, house=nhà cửa/khu dân cư, river=sông, "
                "mountain=núi, forest=rừng, forest_fire=cháy rừng, farm=ruộng đồng/nông nghiệp, village=làng quê, market=chợ, park=công viên, "
                "road=đường/giao thông, airport=sân bay/máy bay, factory=nhà máy/công nghiệp, underwater=đáy biển/sinh vật biển, desert=sa mạc/hạn hán, "
                "snow_land=tuyết/xứ lạnh, construction=công trường/xây dựng, flood=lũ lụt")
EMOTIONS = ["neutral", "happy", "angry", "shocked", "smug", "sad", "confused"]
ACTIONS = ["idle", "talk", "point", "wave", "facepalm", "arms_up", "shrug", "cross_arms", "think", "carry",
           "clap", "nod", "cheer", "present", "listen", "thumbs", "jump"]
ROLES = ["setup", "escalate", "punchline", "other"]

# Đoán bối cảnh theo chủ đề khi Claude chưa chọn (từ khóa tiếng Việt/Anh, không dấu cũng được)
THEME_KEYWORDS = {
    "forest_fire": ["cháy rừng", "wildfire", "forest fire", "bushfire"],
    "flood": ["lũ", "ngập", "lụt", "flood"],
    "forest": ["rừng", "cây xanh", "forest", "jungle"],
    "river": ["sông", "suối", "kênh", "river", "stream"],
    "mountain": ["núi", "đèo", "leo núi", "mountain", "hiking"],
    "house": ["nhà cửa", "nhà ở", "căn hộ", "chung cư", "bất động sản", "house", "home", "apartment", "real estate"],
    "farm": ["ruộng", "lúa", "nông dân", "nông nghiệp", "vườn", "farm", "rice", "harvest"],
    "village": ["làng", "quê", "nông thôn", "village", "countryside"],
    "market": ["chợ", "mua sắm", "siêu thị", "market", "shopping"],
    "park": ["công viên", "dạo", "park"],
    "road": ["đường", "giao thông", "xe máy", "ô tô", "tai nạn", "road", "car", "traffic"],
    "airport": ["sân bay", "máy bay", "chuyến bay", "airport", "flight", "plane"],
    "factory": ["nhà máy", "công nghiệp", "sản xuất", "factory", "industry"],
    "underwater": ["đại dương", "san hô", "cá voi", "ocean", "coral", "whale"],
    "desert": ["sa mạc", "hạn hán", "khô hạn", "desert", "drought"],
    "snow_land": ["tuyết", "băng giá", "xứ lạnh", "snow", "ice", "winter"],
    "construction": ["xây dựng", "công trình", "công trường", "construction", "building"],
    "night_sky": ["sao băng", "thiên văn", "mặt trăng", "nguyệt thực", "nhật thực", "vũ trụ", "sao chổi", "thiên hà", "hành tinh", "ban đêm",
                  "meteor", "astronom", "eclipse", "moon", "space", "planet", "comet", "galaxy", "nasa"],
    "finance": ["giá vàng", "chứng khoán", "cổ phiếu", "lãi suất", "ngân hàng", "tỷ giá", "kinh tế", "lạm phát", "đầu tư", "bitcoin", "tiền",
                "stock", "market", "bank", "economy", "inflation", "price", "invest"],
    "tech": ["công nghệ", "điện thoại", "trí tuệ nhân tạo", "ai ", "phần mềm", "máy tính", "internet", "ứng dụng", "robot", "chip",
             "technology", "software", "phone", "computer", "app", "startup"],
    "hospital": ["sức khỏe", "bệnh", "bác sĩ", "y tế", "vắc xin", "dịch", "thuốc", "bệnh viện", "health", "doctor", "virus", "vaccine", "medical"],
    "classroom": ["học sinh", "trường", "thi ", "giáo dục", "đại học", "lớp học", "tuyển sinh", "school", "student", "exam", "education", "university"],
    "stadium": ["bóng đá", "thể thao", "world cup", "sea games", "olympic", "trận đấu", "vô địch", "football", "soccer", "sport", "match"],
    "beach": ["biển", "du lịch", "bãi biển", "đảo", "nghỉ hè", "beach", "travel", "island", "tourism"],
    "nature": ["thời tiết", "bão", "mưa", "lũ", "rừng", "núi", "môi trường", "khí hậu", "động vật", "weather", "storm", "flood", "forest",
               "climate", "environment", "animal"],
    "city": ["giao thông", "thành phố", "đô thị", "metro", "xe buýt", "kẹt xe", "nhà ở", "traffic", "city", "urban", "housing"],
}


SPEC_KEYWORDS = {
    "sunrise_mountain": ["bình minh", "mặt trời mọc", "sunrise", "dawn"], "sunset_sea": ["hoàng hôn", "mặt trời lặn", "sunset"],
    "moonrise_city": ["trăng lên", "trăng sáng", "moonrise", "full moon"], "moonset_river": ["trăng lặn", "moonset"],
    "starry_sky": ["ngân hà", "bầu trời sao", "milky way", "stars"], "night_village": ["đêm ở quê", "làng đêm"],
    "rice_terraces": ["ruộng bậc thang", "terraces"], "lotus_pond": ["hoa sen", "đầm sen", "lotus"], "waterfall": ["thác", "waterfall"],
    "cave": ["hang động", "hang", "cave"], "volcano": ["núi lửa", "volcano", "lava"], "canyon": ["hẻm núi", "vách đá", "canyon", "cliff"],
    "lake": ["hồ", "lake"], "island": ["đảo", "island"], "savanna": ["châu phi", "thảo nguyên", "savanna", "safari"],
    "jungle": ["rừng nhiệt đới", "rừng rậm", "jungle", "rainforest"], "autumn_forest": ["mùa thu", "autumn"],
    "cherry_blossom": ["mùa xuân", "hoa anh đào", "tết", "spring", "cherry blossom"], "arctic": ["bắc cực", "nam cực", "chim cánh cụt", "arctic", "antarctica", "penguin"],
    "garden": ["khu vườn", "vườn hoa", "garden"], "moon_surface": ["mặt trăng", "phi hành gia", "lunar", "astronaut"],
    "planet_orbit": ["trái đất", "quỹ đạo", "vệ tinh", "earth", "orbit", "satellite"], "space_station": ["trạm vũ trụ", "space station", "iss"],
    "harbor": ["cảng", "tàu biển", "harbor", "port", "ship"], "fishing_village": ["làng chài", "ngư dân", "đánh cá", "fishing"],
    "bridge": ["cầu", "bridge"], "train_station": ["tàu hỏa", "nhà ga", "đường sắt", "metro", "train", "railway"],
    "highway_night": ["cao tốc", "highway"], "alley": ["hẻm", "ngõ", "alley"], "old_town": ["phố cổ", "hội an", "đèn lồng", "trung thu", "old town", "lantern"],
    "skyscrapers": ["nhà cao tầng", "tòa nhà chọc trời", "skyscraper"], "rooftop": ["sân thượng", "rooftop"], "night_market": ["chợ đêm", "night market"],
    "supermarket": ["siêu thị", "supermarket"], "restaurant": ["nhà hàng", "quán ăn", "ẩm thực", "restaurant"], "bedroom": ["phòng ngủ", "giấc ngủ", "ngủ", "sleep", "bedroom"],
    "library": ["thư viện", "đọc sách", "library", "reading"], "gym": ["tập gym", "phòng tập", "gym", "workout"], "playground": ["sân chơi", "playground"],
    "zoo": ["sở thú", "vườn thú", "zoo"], "laboratory": ["phòng thí nghiệm", "nhà khoa học", "nghiên cứu", "laboratory", "scientist"],
    "meeting_room": ["cuộc họp", "phòng họp", "meeting"], "concert_stage": ["ca nhạc", "concert", "sân khấu", "biểu diễn"],
    "museum": ["bảo tàng", "triển lãm", "museum", "exhibition"], "school_yard": ["sân trường", "khai giảng"], "hospital_room": ["phòng bệnh", "nằm viện"],
    "traffic_jam": ["kẹt xe", "tắc đường", "traffic jam"],
}
for _k, _v in SPEC_KEYWORDS.items():
    THEME_KEYWORDS.setdefault(_k, []).extend(_v)


# chủ đề học từ vựng cho trẻ (gộp vào bảng trên)
KIDS_KEYWORDS = {
    "market": ["trái cây", "hoa quả", "rau củ", "quần áo", "fruit", "vegetable", "clothes", "shop"],
    "farm": ["con vật", "động vật nuôi", "nông trại", "gia súc", "farm animal", "animals"],
    "underwater": ["sinh vật biển", "con cá", "sea animal", "fish"],
    "park": ["màu sắc", "hình dạng", "đồ chơi", "thể thao", "colors", "shapes", "toys", "weather", "thời tiết", "mùa"],
    "house": ["gia đình", "đồ dùng", "phòng", "family", "furniture", "room", "household"],
    "kitchen": ["đồ ăn", "thức ăn", "món ăn", "đồ uống", "food", "drink", "meal"],
    "road": ["phương tiện", "giao thông", "xe cộ", "vehicle", "transport"],
    "classroom": ["trường học", "đồ dùng học tập", "số đếm", "con số", "chữ cái", "school", "numbers", "alphabet"],
    "city": ["nghề nghiệp", "công việc", "jobs", "occupations"],
}
for _k, _v in KIDS_KEYWORDS.items():
    THEME_KEYWORDS.setdefault(_k, []).extend(_v)


def _hits(low: str, kws: list[str]) -> int:
    import re

    return sum(len(re.findall(r"(?<![\w])" + re.escape(k.strip()) + r"(?![\w])", low)) for k in kws)


def guess_theme(text: str, default: str = "news_studio") -> str:
    low = f" {(text or '').lower()} "
    best, score = default, 0
    for th, kws in THEME_KEYWORDS.items():
        s = _hits(low, kws)
        if s > score:
            best, score = th, s
    return best


FX_KEYWORDS = {
    "fire": ["cháy", "lửa", "hỏa hoạn", "fire", "burn"],
    "storm": ["bão", "giông", "sấm", "sét", "storm", "thunder", "typhoon", "hurricane"],
    "rain": ["mưa", "rain"],
    "snow": ["tuyết", "snow"],
    "wind": ["gió", "wind", "breeze"],
    "smoke": ["khói", "bụi mịn", "ô nhiễm", "smoke", "pollution", "smog"],
    "fog": ["sương", "fog", "mist"],
    "sun": ["nắng", "nóng", "heat", "sunny", "sun"],
    "leaves": ["mùa thu", "lá rơi", "autumn", "fall leaves"],
}
TOD_KEYWORDS = {"night": ["đêm", "tối", "night", "midnight"], "sunset": ["hoàng hôn", "chiều tà", "sunset", "dusk"],
                "morning": ["sáng sớm", "bình minh", "sunrise", "dawn", "morning"]}


def _best(text: str, table: dict, default):
    low = f" {(text or '').lower()} "
    best, score = default, 0
    for k, kws in table.items():
        s = _hits(low, kws)
        if s > score:
            best, score = k, s
    return best


def guess_fx(text: str, context: str = "") -> str:
    low = (text or "").lower().replace("mưa sao băng", "sao băng").replace("meteor shower", "meteor")  # không phải mưa thật
    if any(k in (context or "").lower() for k in ("sao băng", "meteor")):  # cả bài nói về mưa sao băng → "mưa" không phải mưa thật
        low = low.replace("mưa", "")
    return _best(low, FX_KEYWORDS, "none")


def guess_tod(text: str, seed: str = "") -> str:
    """Thời điểm theo lời nói; không nhắc thì chọn theo video (đa số ban ngày) để các video không giống hệt nhau."""
    t = _best(text, TOD_KEYWORDS, None)
    if t:
        return t
    import hashlib

    h = int(hashlib.sha1(seed.encode("utf-8")).hexdigest()[:6], 16) % 10 if seed else 0
    return ["day", "day", "day", "day", "morning", "morning", "sunset", "sunset", "day", "morning"][h]


def scene_for(text: str, default: str, seed: str = "", context: str = "") -> dict:
    """Bối cảnh + hiệu ứng + thời điểm cho MỘT câu/cảnh theo nội dung (dự phòng khi Claude không chọn)."""
    if any(k in (context or "").lower() for k in ("sao băng", "meteor")):
        text = (text or "").lower().replace("mưa", "sao băng")  # "trận mưa" ở đây là mưa sao băng
    s = guess_theme(text, default)
    return {"setting": s, "fx": guess_fx(text, context), "tod": "night" if s == "night_sky" else guess_tod(text, seed)}


# Hình minh họa THEO TỪNG CÂU (Bản tin ảnh không ảnh kho): từ khóa trong câu → hình dán vẽ bằng code. Thứ tự = ưu tiên (cụ thể trước).
VISUAL_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("gold", ("giá vàng", "vàng miếng", "vàng nhẫn", "sjc", "gold")),
    ("stock", ("chứng khoán", "cổ phiếu", "vn-index", "vnindex", "sàn hose", "nhà đầu tư", "stock", "shares")),
    ("percent", ("lãi suất", "phần trăm", "%", "lạm phát", "interest rate", "inflation")),
    ("bank", ("ngân hàng", "tín dụng", "tiết kiệm", "vay vốn", "bank")),
    ("fuel", ("giá xăng", "xăng", "dầu diesel", "nhiên liệu", "petrol", "fuel")),
    ("police", ("csgt", "cảnh sát", "công an", "police")),
    ("license", ("giấy phép lái", "bằng lái", "gplx", "driving licen")),
    ("gavel", ("xử phạt", "mức phạt", "bị phạt", "phạt tiền", "nghị định", "luật", "tòa án", "khởi tố", "court", "fine")),
    ("document", ("biên bản", "văn bản", "quyết định", "hồ sơ", "công văn", "document")),
    ("steering", ("cầm lái", "điều khiển ô tô", "lái xe", "tập lái", "driving")),
    ("car", ("ô tô", "xe hơi", "chiếc xe", "xe máy", "phương tiện", "giao thông", "car ")),
    ("plane", ("sân bay", "máy bay", "hàng không", "airport", "flight")),
    ("school", ("trường học", "học sinh", "sinh viên", "giáo dục", "school", "student")),
    ("hospital", ("bệnh viện", "y tế", "bác sĩ", "cấp cứu", "hospital")),
    ("factory", ("nhà máy", "sản xuất", "xuất khẩu", "doanh nghiệp", "công ty", "factory", "company")),
    ("coins", ("tỷ đồng", "triệu đồng", "nghìn đồng", "usd", "đô la", "tiền", "money")),
    ("money", ("giá", "chi phí", "thu nhập", "lương", "price", "cost")),
    ("house", ("bất động sản", "nhà ở", "căn hộ", "real estate")),
    ("phone", ("mạng xã hội", "clip", "video", "điện thoại", "facebook", "tiktok", "online")),
    ("globe", ("thế giới", "quốc tế", "toàn cầu", "world", "global")),
    ("calendar", ("thời hạn", "lịch", "deadline", "schedule")),
    ("megaphone", ("thông báo", "kêu gọi", "khuyến cáo", "announce", "warn")),
    ("fire", ("cháy", "hỏa hoạn", "fire")),
    ("up", ("tăng", "rise", "increase")),
    ("down", ("giảm", "fall", "drop")),
]


def visual_props(text: str, given=None, allowed=None, card_sticker: str | None = None, n: int = 3) -> list[str]:
    """1–n hình minh họa cho một câu: Claude ghi line.visual (ưu tiên) → từ khóa trong câu → hình dán của thẻ."""
    ok = (lambda x: x in allowed) if allowed else (lambda x: bool(x))  # noqa: E731
    out = [v for v in (given or []) if isinstance(v, str) and ok(v)]
    low = f" {(text or '').lower()} "
    for name, kws in VISUAL_KEYWORDS:
        if len(out) >= n:
            break
        if name not in out and ok(name) and any((k in low) if not k.strip()[:1].isalnum() else re.search(r"(?<![0-9a-zà-ỹ])" + re.escape(k.strip()) + r"(?![a-zà-ỹ])", low) for k in kws):
            out.append(name)
    if card_sticker and ok(card_sticker) and card_sticker not in out and len(out) < n:
        out.append(card_sticker)
    return out[:n]


def clean_bg(bg, default_setting: str, text: str = "", seed: str = "", context: str = "") -> dict:
    """Chuẩn hóa {scene|setting, fx, tod} do Claude ghi; thiếu/sai → đoán theo câu."""
    g = scene_for(text, default_setting, seed, context)
    if isinstance(bg, dict):
        s = bg.get("scene") or bg.get("setting")
        if s in SETTINGS:
            g["setting"] = s
        if bg.get("fx") in FX:
            g["fx"] = bg["fx"]
        if bg.get("tod") in TOD:
            g["tod"] = bg["tod"]
    if g["fx"] == "none":
        g["fx"] = None
    return g
