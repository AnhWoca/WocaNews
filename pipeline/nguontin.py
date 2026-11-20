"""Nguồn tin hôm nay: chủ đề NÓNG trong ngày từ 5 báo quốc tế — AP News, CNN, The New York Times, NBC News, ABC News —
và 3 báo Việt Nam — VnExpress, Tuổi Trẻ, Thanh Niên (RSS chính thức, tiêu đề tiếng Việt sẵn, không cần dịch) — CẦN MẠNG.

Chỉ để THAM KHẢO xem vấn đề nào đang nóng: lấy tiêu đề + tóm tắt ngắn + link công khai (RSS / trang tin rút gọn),
không chép nội dung bài. Video vẫn đi qua quy trình research bình thường (Claude đọc bài, tìm nguồn, kiểm chứng).

- NYT, NBC, ABC: RSS chính thức. CNN: RSS đã ngừng (2023) → đọc danh sách tiêu đề ở lite.cnn.com (theo thứ tự trang chủ).
  AP: chặn truy cập tự động → lấy tiêu đề AP trong 24 giờ qua từ Google News RSS (link là link chuyển hướng của Google).
- Độ "nóng": bài ở trang chủ / đọc nhiều, đứng đầu danh sách, mới đăng, và NHIỀU BÁO cùng đưa (gom cụm theo từ khóa).
  Ưu tiên chủ đề kinh tế, tài chính, chứng khoán, chiến tranh – chiến sự.
- LƯU LẠI: danh sách tin (`cache.json`) + bản dịch (`dich.json`) giữ trên máy — mở lại trang KHÔNG tải/dịch lại; chỉ tải tin
  mới khi bấm "Làm mới" (hoặc khi đệm cũ hơn `nguontin.auto_refresh_min` phút nếu đặt > 0). Tiêu đề đã dịch dùng lại theo cụm tin.
- Dịch tiếng Việt: Claude Code trên máy (mô hình nhỏ `nguontin.translate_model`, mỗi lần làm mới ~1–3 lượt), chỉ lưu
  bản dịch chữ (`project/_nguon_tin/dich.json`) để không dịch lại.
- Ảnh gợi ý: KHÔNG tải/lưu — chỉ trả ĐỊA CHỈ ảnh (từ RSS + trang bài, đọc lúc người dùng mở tin); trình duyệt tự tải từ
  máy chủ của báo. Ảnh báo có bản quyền → chỉ để tham khảo, không đưa vào video.
Không gửi thông tin cá nhân: User-Agent chung, chỉ GET các địa chỉ cố định / link bài thuộc 5 báo.
"""
from __future__ import annotations

import hashlib
import html
import json
import re
import threading
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime

from .config import ROOT

UA = "WocaNews/1.0 (local news tool; headlines)"
DIR = ROOT / "project" / "_nguon_tin"
CACHE = DIR / "cache.json"
DICH = DIR / "dich.json"
CACHE_MIN = 0  # phút tự tải lại (mặc định 0 = không tự tải, chỉ khi bấm "Làm mới"); config nguontin.auto_refresh_min
MEDIA = "{http://search.yahoo.com/mrss/}"
GN = "https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q="

SOURCES = {"ap": "AP News", "cnn": "CNN", "nyt": "The New York Times", "nbc": "NBC News", "abc": "ABC News",
           "vne": "VnExpress", "tt": "Tuổi Trẻ", "tn": "Thanh Niên"}
VI_SOURCES = ("vne", "tt", "tn")  # báo tiếng Việt: không dịch, gom cụm riêng
# (mã báo, mục, điểm mục, kiểu, địa chỉ)
FEEDS = [
    ("ap", "home", 1, "gnews", GN + urllib.parse.quote("when:1d site:apnews.com")),
    ("ap", "priority", 1, "gnews", GN + urllib.parse.quote("when:1d site:apnews.com (war OR military OR economy OR stocks OR markets OR inflation OR tariffs OR Fed)")),
    ("cnn", "home", 3, "cnnlite", "https://lite.cnn.com/"),
    ("nyt", "home", 3, "rss", "https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml"),
    ("nyt", "most", 4, "rss", "https://rss.nytimes.com/services/xml/rss/nyt/MostViewed.xml"),
    ("nyt", "world", 1, "rss", "https://rss.nytimes.com/services/xml/rss/nyt/World.xml"),
    ("nyt", "business", 1, "rss", "https://rss.nytimes.com/services/xml/rss/nyt/Business.xml"),
    ("nyt", "economy", 1, "rss", "https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml"),
    ("nbc", "home", 3, "rss", "https://feeds.nbcnews.com/nbcnews/public/news"),
    ("nbc", "world", 1, "rss", "https://feeds.nbcnews.com/nbcnews/public/world"),
    ("nbc", "business", 1, "rss", "https://feeds.nbcnews.com/nbcnews/public/business"),
    ("abc", "home", 3, "rss", "https://abcnews.go.com/abcnews/topstories"),
    ("abc", "world", 1, "rss", "https://abcnews.go.com/abcnews/internationalheadlines"),
    ("abc", "business", 1, "rss", "https://abcnews.go.com/abcnews/moneyheadlines"),
    # báo Việt Nam (RSS chính thức)
    ("vne", "home", 3, "rss", "https://vnexpress.net/rss/tin-noi-bat.rss"),
    ("vne", "most", 4, "rss", "https://vnexpress.net/rss/tin-xem-nhieu.rss"),
    ("vne", "world", 1, "rss", "https://vnexpress.net/rss/the-gioi.rss"),
    ("vne", "business", 1, "rss", "https://vnexpress.net/rss/kinh-doanh.rss"),
    ("vne", "law", 1, "rss", "https://vnexpress.net/rss/phap-luat.rss"),
    ("tt", "home", 3, "rss", "https://tuoitre.vn/rss/thoi-su.rss"),
    ("tt", "world", 1, "rss", "https://tuoitre.vn/rss/the-gioi.rss"),
    ("tt", "business", 1, "rss", "https://tuoitre.vn/rss/kinh-doanh.rss"),
    ("tt", "law", 1, "rss", "https://tuoitre.vn/rss/phap-luat.rss"),
    ("tn", "home", 3, "rss", "https://thanhnien.vn/rss/home.rss"),
    ("tn", "world", 1, "rss", "https://thanhnien.vn/rss/the-gioi.rss"),
    ("tn", "business", 1, "rss", "https://thanhnien.vn/rss/kinh-te.rss"),
    ("tn", "law", 1, "rss", "https://thanhnien.vn/rss/thoi-su/phap-luat.rss"),
]
# chỉ đọc trang bài (lấy ảnh) thuộc các tên miền này
ARTICLE_HOSTS = ("nytimes.com", "nbcnews.com", "today.com", "msnbc.com", "cnn.com", "abcnews.go.com", "abcnews.com", "apnews.com",
                 "vnexpress.net", "tuoitre.vn", "thanhnien.vn")

# chủ đề → từ khóa (so khớp theo ranh giới từ, chữ thường)
TOPICS: dict[str, list[str]] = {
    "chien-su": [
        "war", "wars", "warfare", "troops", "soldiers", "missile", "missiles", "drone", "drones",
        "airstrike", "airstrikes", "missile strike", "drone strike", "attacked", "terror attack", "bomb", "bombing",
        "shelling", "invasion", "ceasefire", "cease-fire", "truce", "hostages", "weapons", "nuclear weapons",
        "frontline", "front line", "offensive", "hamas", "hezbollah", "houthi", "houthis", "rebels", "militants",
        "insurgents", "warship", "artillery", "shot down",
        "chiến tranh", "chiến sự", "giao tranh", "tên lửa", "không kích", "pháo kích", "máy bay không người lái", "ngừng bắn",
        "đình chiến", "con tin", "xâm lược", "tiền tuyến", "phiến quân", "đánh bom", "binh sĩ", "quân đội", "tàu chiến", "vũ khí hạt nhân",
    ],
    "chung-khoan": [
        "stock", "stocks", "shares", "wall street", "dow", "s&p", "s&p 500", "nasdaq", "investors", "ipo", "sell-off",
        "selloff", "rally", "bond", "bonds", "treasury", "treasuries", "yields", "bitcoin", "crypto", "cryptocurrency",
        "earnings", "nvidia", "hedge fund", "dollar", "currency", "stock market", "markets", "gold price", "oil prices",
        "valuation",
        "chứng khoán", "vn-index", "cổ phiếu", "nhà đầu tư", "trái phiếu", "tiền số", "tiền mã hóa", "phố wall", "giá vàng", "vàng miếng",
    ],
    "tai-chinh": [
        "bank", "banks", "banking", "fed", "federal reserve", "interest rate", "interest rates", "rate cut", "rate hike",
        "powell", "mortgage", "mortgages", "loan", "loans", "debt", "lenders", "finance", "financial", "funds", "tax",
        "taxes", "budget", "deficit", "billion", "trillion", "merger", "acquisition", "debt limit",
        "ngân hàng", "lãi suất", "tín dụng", "nợ xấu", "tỷ giá", "ngân sách", "thuế", "khoản vay", "huy động vốn", "tỉ giá",
    ],
    "kinh-te": [
        "economy", "economic", "economists", "inflation", "recession", "gdp", "jobs report", "unemployment", "jobs",
        "tariff", "tariffs", "trade war", "trade deal", "trade deals", "exports", "imports", "prices", "retail", "wages",
        "layoffs", "manufacturing", "supply chain", "oil", "opec", "gas prices", "housing", "sanctions", "energy",
        "kinh tế", "lạm phát", "tăng trưởng", "xuất khẩu", "nhập khẩu", "thuế quan", "giá xăng", "bất động sản", "doanh nghiệp",
        "giá cả", "chuỗi cung ứng", "cấm vận",
    ],
}
PRIORITY = ("kinh-te", "tai-chinh", "chung-khoan", "chien-su")
TOPIC_ORDER = ("chien-su", "chung-khoan", "tai-chinh", "kinh-te")
# ranh giới từ theo chữ Unicode (\w): từ khóa tiếng Việt có dấu không khớp nhầm giữa từ
_TOPIC_RE = {k: re.compile(r"(?<![\w])(" + "|".join(re.escape(w) for w in ws) + r")(?![\w])") for k, ws in TOPICS.items()}
# tên nước / lãnh đạo / địa danh vùng chiến sự: chỉ là gợi ý — CẢ NHÓM cộng tối đa 1 điểm cho "chien-su",
# nên một tin chỉ nhắc "Nga", "Putin" (ngoại giao, kinh tế…) không bị gắn chiến sự nếu không có từ chỉ giao tranh
WAR_HINTS = re.compile(r"(?<![a-z0-9])(" + "|".join(re.escape(w) for w in [
    "ukraine", "ukrainian", "zelenskyy", "zelensky", "russia", "russian", "putin", "kremlin", "kyiv", "crimea", "gaza",
    "israel", "israeli", "netanyahu", "west bank", "iran", "iranian", "tehran", "sudan", "taiwan strait", "strait of hormuz",
    "nato", "pentagon", "hegseth", "navy", "nuclear", "north korea", "syria", "lebanon", "yemen", "middle east", "mideast",
    "palestinian", "palestinians", "kerch",
]) + r")(?![a-z0-9])")
# từ giao tranh dễ lẫn nghĩa (đình công, tấn công mạng, "quân đội" trong tin hợp tác…): MỖI TỪ 1 điểm dù ở tiêu đề →
# cần đi kèm tên vùng chiến sự hoặc từ giao tranh rõ ràng mới đủ 2 điểm
WAR_MEDIUM = re.compile(r"(?<![a-z0-9])(" + "|".join(re.escape(w) for w in [
    "military", "army", "strike", "strikes", "attack", "attacks", "attacked", "bombers", "retaliate", "retaliation",
    "escalation", "shot", "killed", "cease-fires", "ceasefires", "sabotage", "sabotaged", "spying", "spied", "defense",
]) + r")(?![a-z0-9])")
# chuyên mục (category) của NYT → chủ đề (bỏ "Defense and Military Forces": NYT gắn cho cả tin chính trị)
CAT_TOPICS = {
    "chien-su": re.compile(r"war and armed conflicts|invasion of ukraine|israel-gaza|terrorism|missiles|drones \(pilotless|nuclear weapons"),
    "chung-khoan": re.compile(r"stocks and bonds|wall street|initial public offering|stock exchange|virtual currency|bitcoin|hedge funds"),
    "tai-chinh": re.compile(r"federal reserve|interest rates|mortgages|credit and debt|federal budget|taxation|mergers"),
    "kinh-te": re.compile(r"economic conditions|inflation|recession|customs \(tariff\)|international trade|labor and jobs|unemployment|oil \(petroleum\)|layoffs"),
}
# mục của CNN theo đường dẫn
CNN_SECTIONS = {"business": "business", "economy": "economy", "markets": "business", "investing": "business", "world": "world"}

_STOP = set(
    """a an the and or but of to in on at for from by with as is are was were be been has have had it its this that
    these those he she they his her their after before over under into about amid than more most new news says said
    what why how who when where will would could can may not no up out off just now live updates update video watch
    first last year years day days week weeks report reports us u.s. one two three latest here""".split()
)
# từ tiếng Việt quá chung (gom cụm tin báo Việt theo cặp âm tiết)
_VI_STOP = set("""của và là có được cho các những với người một này đó khi đã sẽ đang vào ra trong ngoài tại từ theo về như
    không hơn nhiều sau trước lên xuống bị để thì mà còn cũng rằng việc năm ngày tháng giờ tới nay hôm vừa mới vẫn""".split())
# cặp âm tiết tiếng Việt quá chung (không đủ để coi là cùng một tin)
_VI_WEAK = {"việt nam", "nhất việt", "lớn nhất", "tốt nhất", "doanh nghiệp", "tập đoàn", "ra mắt", "chính thức", "thương hiệu",
            "hôm nay", "tp.hcm", "hà nội", "làm việc", "nơi làm", "cao cấp", "hợp tác", "tài chính", "ngân hàng", "thế giới",
            "dự án", "người dân", "ông trump", "tổng thống", "ông putin", "thủ tướng", "tin tức", "quốc tế", "cơ quan", "thành phố", "công ty", "kinh doanh", "thị trường", "triệu đồng", "tỷ đồng", "tỉ đồng"}
_WEAK = {"trump", "president", "biden", "administration", "officials", "government", "people", "world", "american", "americans", "state", "house",
         "china", "chinese", "russia", "russian", "putin", "ukraine", "ukrainian", "iran", "iranian", "israel", "japan", "europe",
         "war", "trump's", "takeaways", "talks", "deal", "says", "plan", "world's"}


def _clean(s: str | None) -> str:
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    return re.sub(r"\s+", " ", s).strip()


def _fetch(url: str, timeout: int = 15, limit: int = 4_000_000) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/xml, text/xml, text/html"})
    with urllib.request.urlopen(req, timeout=timeout) as r:  # noqa: S310 — địa chỉ cố định / link bài đã kiểm tên miền
        return r.read(limit)


def _ts(raw: str | None) -> float | None:
    if not raw:
        return None
    try:
        return parsedate_to_datetime(raw.strip()).timestamp()
    except (TypeError, ValueError):
        return None


def _rss_images(it) -> list[str]:
    out = []
    for el in [*it.findall(f"{MEDIA}content"), *it.iter(f"{MEDIA}thumbnail"), *it.findall("enclosure")]:
        u = el.get("url") or ""
        medium, typ = el.get("medium") or "", el.get("type") or ""
        if not u.startswith("http") or medium == "video" or typ.startswith("video") or u.endswith(".m3u8"):
            continue
        out.append(u)
    return list(dict.fromkeys(out))[:4]


def _parse_rss(src, section, weight, data: bytes) -> list[dict]:
    root = ET.fromstring(data)
    out = []
    for rank, it in enumerate(root.iter("item")):
        title = _clean(it.findtext("title"))
        link = (it.findtext("link") or "").strip()
        if not title or not link.startswith("http"):
            continue
        ts = _ts(it.findtext("pubDate")) or _ts(it.findtext("dateTimeWritten"))
        raw_desc = it.findtext("description") or ""
        summary = _clean(raw_desc)
        if len(summary) > 320:
            summary = summary[:317].rsplit(" ", 1)[0] + "…"
        cats = [_clean(c.text) for c in it.findall("category") if c.text]
        if "nytimes.com" in link or "abcnews" in link:
            link = link.split("?")[0]
        out.append({"source": src, "section": section, "rank": rank, "title": title, "summary": summary, "link": link,
                    "published": ts, "cats": cats[:8], "video": "/video/" in link,
                    "img": list(dict.fromkeys(_rss_images(it) + re.findall(r'<img[^>]+src="(https://[^"]+)"', raw_desc)))[:4]})
    return out


def _parse_gnews(src, section, weight, data: bytes) -> list[dict]:
    """Google News: tiêu đề có đuôi " - AP News"; chỉ nhận bài đúng báo đó."""
    root = ET.fromstring(data)
    out = []
    for rank, it in enumerate(root.iter("item")):
        title = _clean(it.findtext("title"))
        srcname = _clean(it.findtext("source"))
        if not title.endswith(" - AP News") and srcname != "AP News":
            continue
        title = re.sub(r"\s+-\s+AP News$", "", title)
        out.append({"source": src, "section": section, "rank": rank, "title": title, "summary": "",
                    "link": (it.findtext("link") or "").strip(), "published": _ts(it.findtext("pubDate")),
                    "cats": [], "video": False, "img": [], "via": "google"})
    return out


def _parse_cnnlite(src, section, weight, data: bytes) -> list[dict]:
    page = data.decode("utf-8", "replace")
    out = []
    now = time.time()
    for rank, m in enumerate(re.finditer(r'<li class="card--lite">\s*<a href="([^"]+)">\s*(.*?)\s*</a>', page, re.S)):
        path, title = m.group(1), _clean(m.group(2))
        d = re.match(r"/(\d{4})/(\d{2})/(\d{2})/([a-z-]+)/", path)
        if not title or not d:
            continue
        day = time.mktime((int(d[1]), int(d[2]), int(d[3]), 12, 0, 0, 0, 0, -1))
        out.append({"source": src, "section": CNN_SECTIONS.get(d[4], "home"), "rank": rank, "title": title, "summary": "",
                    "link": "https://www.cnn.com" + path, "published": min(day, now), "cats": [d[4]], "video": "/video/" in path, "img": [],
                    "dateOnly": True})
    return out


PARSERS = {"rss": _parse_rss, "gnews": _parse_gnews, "cnnlite": _parse_cnnlite}


def _topics(item: dict) -> list[str]:
    """Điểm từng chủ đề: từ khóa ở tiêu đề ×2, ở tóm tắt ×1 (mỗi từ một lần), chuyên mục của báo ×2 → đạt ≥ 2 mới gắn."""
    title, summ = item["title"].lower(), item["summary"].lower()
    cats = " | ".join(item.get("cats", [])).lower()
    found = []
    for k in TOPIC_ORDER:
        th = set(_TOPIC_RE[k].findall(title))
        pts = 2 * len(th) + len(set(_TOPIC_RE[k].findall(summ)) - th)
        if k == "chien-su":
            text = title + " " + summ
            if WAR_HINTS.search(text):
                pts += 1
            pts += len(set(WAR_MEDIUM.findall(text)))
        if CAT_TOPICS[k].search(cats):
            pts += 2
        if pts >= 2:
            found.append(k)
    if not found and ("business" in item["sections"] or "economy" in item["sections"]):
        found = ["kinh-te"]
    return found


def _keys(text: str, vi: bool = False) -> set[str]:
    if vi:  # tiếng Việt: mỗi âm tiết ngắn → dùng CẶP âm tiết liền nhau (bỏ cặp có từ quá chung)
        syl = re.findall(r"[\w\-]+", text.lower())
        return {f"{a} {b}" for a, b in zip(syl, syl[1:]) if a not in _VI_STOP and b not in _VI_STOP and not (a.isdigit() and b.isdigit())}
    words = re.findall(r"[a-z0-9][a-z0-9'’\-]*", text.lower())
    return {w.strip("'’-").removesuffix("'s").removesuffix("’s") for w in words if len(w) > 2 and w not in _STOP}


def _same_story(a: set[str], b: set[str], vi: bool = False) -> bool:
    common = a & b
    strong = common - (_VI_WEAK if vi else _WEAK)
    if vi:
        return len(strong) >= 3 or (len(strong) >= 2 and len(strong) / max(1, min(len(a), len(b))) >= 0.3)
    if len(strong) >= 3:
        return True
    return len(strong) >= 2 and len(common) / max(1, min(len(a), len(b))) >= 0.45


def _hid(s: str) -> str:
    return hashlib.sha1(s.encode("utf-8")).hexdigest()[:12]


def collect(hours: int = 30) -> dict:
    """Tải mọi nguồn song song → gộp bài trùng → gom cụm tin giữa các báo → chấm điểm nóng → sắp xếp."""
    errors: list[str] = []

    def one(f):
        src, section, w, kind, url = f
        try:
            return [{**x, "weight": w} for x in PARSERS[kind](src, section, w, _fetch(url))]
        except Exception as e:  # mạng/định dạng lỗi → bỏ mục đó, vẫn trả phần còn lại
            errors.append(f"{SOURCES[src]} ({section}): {e}")
            return []

    with ThreadPoolExecutor(max_workers=len(FEEDS)) as ex:
        raw = [x for lst in ex.map(one, FEEDS) for x in lst]

    now = time.time()
    by_link: dict[str, dict] = {}
    for x in raw:
        if x["published"] and now - x["published"] > hours * 3600 + (12 * 3600 if x.get("dateOnly") else 0):
            continue
        key = x["link"] if x["source"] != "ap" else "ap:" + x["title"].lower()
        cur = by_link.get(key)
        if not cur:
            by_link[key] = {**x, "sections": [x["section"]]}
            continue
        if x["section"] not in cur["sections"]:
            cur["sections"].append(x["section"])
        cur["rank"] = min(cur["rank"], x["rank"])
        cur["cats"] = list(dict.fromkeys(cur["cats"] + x["cats"]))[:8]
        cur["img"] = list(dict.fromkeys(cur["img"] + x["img"]))[:4]
    items = list(by_link.values())
    for x in items:
        x["topics"] = _topics(x)
        x["keys"] = _keys(x["title"] + " " + x["summary"][:120], x["source"] in VI_SOURCES)
        sec_pts = sum(w for s, sec, w, _k, _u in FEEDS if s == x["source"] and sec in x["sections"])
        fresh = 0.0
        if x["published"] and not x.get("dateOnly"):
            fresh = max(0.0, 3.0 - max(0.0, (now - x["published"]) / 3600) / 4)
        elif x.get("dateOnly"):
            fresh = 1.5
        x["score"] = sec_pts + max(0.0, 3.0 - x["rank"] / 5) + fresh - (1.5 if x["video"] else 0)

    items.sort(key=lambda x: -x["score"])
    clusters: list[list[dict]] = []
    for x in items:
        for c in clusters:
            if (x["source"] in VI_SOURCES) == (c[0]["source"] in VI_SOURCES) and _same_story(x["keys"], c[0]["keys"], x["source"] in VI_SOURCES):  # so với bài chính của cụm (tránh nối dây)
                c.append(x)
                break
        else:
            clusters.append([x])

    out = []
    for its in clusters:
        lead = its[0]
        srcs = sorted({x["source"] for x in its}, key=list(SOURCES).index)
        cnt: dict[str, int] = {}
        for x in its:
            for t in x["topics"]:
                cnt[t] = cnt.get(t, 0) + 1
        topics = sorted({*lead["topics"], *(t for t, n in cnt.items() if n >= 2)}, key=TOPIC_ORDER.index)
        prio = any(t in PRIORITY for t in topics)
        hot = lead["score"] + 4 * (len(srcs) - 1) + min(3, len(its) - len(srcs)) * 1.0
        others = [x for x in sorted(its[1:], key=lambda y: -y["score"])]
        # tóm tắt: bài chính không có (CNN/AP) → lấy của bài cùng cụm
        summary = lead["summary"] or next((x["summary"] for x in others if x["summary"]), "")
        out.append({
            "id": _hid(lead["link"]),
            "lang": "vi" if lead["source"] in VI_SOURCES else "en",
            "title": lead["title"],
            "summary": summary,
            "link": lead["link"],
            "via": lead.get("via"),
            "source": lead["source"],
            "published": max((x["published"] or 0) for x in its) or None,
            "topics": topics,
            "priority": prio,
            "sources": srcs,
            "hot": round(hot, 1),
            "sortScore": round(hot + (8 if prio else 0), 1),
            "img": list(dict.fromkeys(i for x in its for i in x["img"]))[:6],
            "related": [{"title": x["title"], "link": x["link"], "source": x["source"], "via": x.get("via")} for x in others][:6],
        })
    out.sort(key=lambda c: -c["sortScore"])
    for c in sorted(out, key=lambda c: -c["hot"])[:6]:
        c["top"] = True
    return {"fetched": now, "count": len(out), "sources": SOURCES, "errors": errors, "items": out}


# ------------------------------------------------------------------ dịch tiếng Việt (nền, có đệm)
_tr_lock = threading.Lock()
_tr_state: dict = {"running": False, "error": "", "done": 0, "total": 0}


def _dich_load() -> dict:
    try:
        return json.loads(DICH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def _dich_save(d: dict) -> None:
    DIR.mkdir(parents=True, exist_ok=True)
    # giữ tối đa ~3000 mục mới nhất
    if len(d) > 3000:
        d = dict(sorted(d.items(), key=lambda kv: kv[1].get("at", 0))[-3000:])
    DICH.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")


def _texts(data: dict, top: int) -> list[tuple[str, str, str]]:
    """Danh sách: CHỈ tiêu đề bài chính của các cụm đầu (tóm tắt + tiêu đề báo khác dịch khi mở tin — tiết kiệm token)."""
    d = _dich_load()
    out = []
    for c in data["items"][:top]:
        if c.get("lang") == "vi":
            continue
        # cụm tin đã có bản dịch (bài chính đổi sang báo khác sau khi làm mới) → dùng lại, không dịch lại
        if any(_hid(r["title"]) in d for r in c.get("related") or []):
            continue
        out.append((_hid(c["title"]), c["title"], ""))
    return out


# Gọi Claude GỌN cho việc dịch: thay hướng dẫn mặc định của Claude Code bằng một câu ngắn, không gửi định nghĩa công cụ,
# không nạp máy chủ MCP / lệnh / skill, chạy ở thư mục tạm để không kèm CLAUDE.md dài của dự án.
# (Không dùng --bare: chế độ đó bỏ đọc thông tin đăng nhập → hỏng tài khoản gói Claude.)
LEAN_ARGS = ["--tools", "", "--strict-mcp-config", "--disable-slash-commands"]
# Vào/ra dạng dòng "số<TAB>chữ" thay cho JSON: đo 2026-11-19 với 30 tiêu đề, chữ ra giảm ~5.300 → ~1.500 token
TRANSLATE_SYSTEM = (
    "Dịch tin tức Anh → Việt. Mỗi dòng vào: số<TAB>tiêu đề[<TAB>tóm tắt]. Trả đúng số dòng đó, mỗi dòng: "
    "số<TAB>tiêu đề tiếng Việt[<TAB>tóm tắt tiếng Việt], không kèm chữ nào khác. Văn phong báo Việt Nam; giữ tên "
    "người/công ty; tên nước, tổ chức theo cách gọi quen ở Việt Nam (Nhà Trắng, Lầu Năm Góc, Fed, Phố Wall); không thêm "
    "bớt ý; số thập phân dùng dấu phẩy, tiền dạng \"81,3 tỷ USD\"."
)
BATCH = 60


def _one_line(s: str) -> str:
    return re.sub(r"\s+", " ", s or "").strip()


def _translate_batch(cfg, batch: list[tuple[str, str, str]]) -> dict:
    import tempfile

    from . import claude_acct

    lines = "\n".join(f"{i}\t{_one_line(t)}" + (f"\t{_one_line(s)}" if s else "") for i, (_k, t, s) in enumerate(batch, 1))
    from pathlib import Path

    from . import gemini_acct

    if gemini_acct.use_for("translate"):  # "Ưu tiên Gemini": dịch bằng Gemini CLI (mô hình nhanh); lỗi thì quay về Claude
        gcode, gtext = gemini_acct.run(TRANSLATE_SYSTEM + "\n\n" + lines, step="dịch tiêu đề Nguồn tin", edit=False, timeout=300,
                                       model=(cfg.raw.get("ai") or {}).get("gemini_fast_model", "gemini-2.5-flash"), cwd=Path(tempfile.gettempdir()))
        got = _parse_lines(gtext, batch) if gcode == 0 else {}
        if got:
            return got
        if not gemini_acct.pref().get("fallback", True):
            raise RuntimeError(f"Gemini không trả bản dịch ({gcode}): {(gtext or '')[:200]}")
    model = (cfg.raw.get("nguontin") or {}).get("translate_model", "haiku")
    code, text = claude_acct.run_claude(
        cfg, lines, (), timeout=300, cwd=tempfile.gettempdir(),
        extra=["--max-turns", "1", *(["--model", model] if model else []), *LEAN_ARGS, "--system-prompt", TRANSLATE_SYSTEM],
    )
    if code == 75:
        raise RuntimeError(text)
    out = _parse_lines(text, batch)
    if code != 0 or not out:
        raise RuntimeError(f"Claude không trả bản dịch ({code}): {(text or '')[:200]}")
    return out


def _parse_lines(text: str, batch: list[tuple[str, str, str]]) -> dict:
    """Câu trả lời dạng dòng "số<TAB>tiêu đề[<TAB>tóm tắt]" → {khóa: {t, s}}."""
    out: dict = {}
    for ln in (text or "").splitlines():
        m = re.match(r"\s*(\d+)\s*[\t|]\s*(.+)$", ln)
        if not m or not (1 <= int(m.group(1)) <= len(batch)):
            continue
        parts = [p.strip() for p in m.group(2).split("\t")]
        k = batch[int(m.group(1)) - 1][0]
        out[k] = {"t": parts[0], "s": parts[1] if len(parts) > 1 else ""}
    return out


def _store(batch: list[tuple[str, str, str]], res: dict) -> int:
    """Ghi bản dịch vào đệm (gộp với mục đã có: tiêu đề dịch trước, tóm tắt dịch sau khi mở tin)."""
    n = 0
    with _tr_lock:
        d = _dich_load()
        at = time.time()
        for k, _t, s in batch:
            v = res.get(k)
            if not isinstance(v, dict) or not v.get("t"):
                continue
            e = {**d.get(k, {}), "t": str(v["t"]).strip(), "at": at}
            if s:
                e["s"] = str(v.get("s") or "").strip()
            d[k] = e
            n += 1
        _dich_save(d)
    return n


def _translate_worker(cfg, todo: list[tuple[str, str, str]]) -> None:
    try:
        for i in range(0, len(todo), BATCH):
            batch = todo[i:i + BATCH]
            _store(batch, _translate_batch(cfg, batch))
            _tr_state["done"] += len(batch)
    except Exception as e:  # noqa: BLE001
        _tr_state["error"] = str(e)[:300]
    finally:
        _tr_state["running"] = False


def start_translate(cfg, data: dict) -> None:
    conf = cfg.raw.get("nguontin") or {}
    if not conf.get("translate", True):
        return
    with _tr_lock:
        if _tr_state["running"]:
            return
        d = _dich_load()
        todo = [x for x in _texts(data, int(conf.get("translate_top", 60))) if x[0] not in d]
        todo = list({k: (k, t, s) for k, t, s in todo}.values())
        if not todo:
            return
        _tr_state.update(running=True, error="", done=0, total=len(todo))
    threading.Thread(target=_translate_worker, args=(cfg, todo), daemon=True).start()


def _apply_item(c: dict, d: dict) -> dict:
    if c.get("lang") == "vi":  # báo Việt: tiêu đề/tóm tắt đã là tiếng Việt
        c["titleVi"], c["summaryVi"] = c["title"], c["summary"]
        for r in c["related"]:
            r["titleVi"] = r["title"]
        return c
    v = d.get(_hid(c["title"])) or next((d[_hid(r["title"])] for r in c.get("related") or [] if _hid(r["title"]) in d), None)
    if v:
        c["titleVi"] = v["t"]
        if v.get("s"):
            c["summaryVi"] = v["s"]
    for r in c["related"]:
        rv = d.get(_hid(r["title"]))
        if rv:
            r["titleVi"] = rv["t"]
    return c


def _apply_vi(data: dict) -> dict:
    d = _dich_load()
    for c in data["items"]:
        _apply_item(c, d)
    data["translate"] = dict(_tr_state)
    return data


def translate_item(cfg, item: dict) -> dict:
    """Khi mở một tin: dịch tóm tắt + tiêu đề các báo khác trong cụm (một lượt nhỏ), lưu đệm, trả tin đã gắn bản dịch."""
    if not (cfg.raw.get("nguontin") or {}).get("translate", True) or item.get("lang") == "vi":
        return _apply_item(item, _dich_load())
    d = _dich_load()
    need: list[tuple[str, str, str]] = []
    k = _hid(item["title"])
    if k not in d or (item["summary"] and "s" not in d[k]):
        need.append((k, item["title"], item["summary"]))
    for r in item["related"]:
        rk = _hid(r["title"])
        if rk not in d and all(rk != x[0] for x in need):
            need.append((rk, r["title"], ""))
    if need:
        _store(need, _translate_batch(cfg, need))
        d = _dich_load()
    return _apply_item(item, d)


def load(cfg, fresh: bool = False) -> dict:
    """Đọc từ ĐỆM ĐÃ LƯU (mở lại trang không tải lại) — chỉ tải mới khi bấm "Làm mới" (fresh), chưa có đệm, hoặc đệm cũ hơn
    nguontin.auto_refresh_min phút (> 0). Mạng lỗi thì trả bản đệm cũ kèm lỗi. Tự dịch tiêu đề CHƯA dịch (nền)."""
    auto_min = float((cfg.raw.get("nguontin") or {}).get("auto_refresh_min", CACHE_MIN) or 0)
    old = None
    if CACHE.exists():
        try:
            old = json.loads(CACHE.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            old = None
    if old and not fresh and (auto_min <= 0 or time.time() - old.get("fetched", 0) < auto_min * 60) and any(
            c.get("lang") == "vi" for c in old.get("items") or []) | (not _wants_vi(cfg)):
        data = {**old, "cached": True}
    else:
        data = collect()
        if not data["items"] and old:
            data = {**old, "cached": True, "errors": data["errors"] or ["Không tải được tin mới"]}
        else:
            DIR.mkdir(parents=True, exist_ok=True)
            CACHE.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            data["cached"] = False
    start_translate(cfg, data)
    return _apply_vi(data)


def _wants_vi(cfg) -> bool:
    """Đệm cũ (trước khi có báo Việt) → tải lại một lần để có tin báo Việt."""
    return bool((cfg.raw.get("nguontin") or {}).get("vi_sources", True))


def find(cfg, iid: str) -> dict | None:
    return next((c for c in load(cfg)["items"] if c["id"] == iid), None)


def translate_status() -> dict:
    return dict(_tr_state)


# ------------------------------------------------------------------ ảnh gợi ý (chỉ địa chỉ, đọc lúc mở tin)
_IMG_EXT = re.compile(r"\.(jpe?g|png|webp)(\?|$)", re.I)
_IMG_HOSTS = ("static01.nyt.com", "media-cldnry.s-nbcnews.com", "media.cnn.com", "cdn.cnn.com", "i.abcnewsfe.com",
              "s.abcnews.com", "dims.apnews.com", "assets.apnews.com", "vnecdn.net", "tuoitre.vn", "mediacdn.vn", "thanhnien.vn")
_IMG_BAD = re.compile(r"logo|icon|sprite|avatar|favicon|placeholder|byline|author|headshot|profile|promo-graphics|1x1|pixel|blank\.|/ads?/|newsletter|podcast|hpMain|horizontal-", re.I)
# cỡ ảnh ghi trong địa chỉ (ảnh thu nhỏ của tin khác) → bỏ ảnh nhỏ
_SIZE_HINTS = (re.compile(r"(?<![a-z0-9])w_(\d+)"), re.compile(r"(?<![a-z0-9])h_(\d+)"), re.compile(r"focal-(\d+)x"),
               re.compile(r"_(\d{2,4})\.(?:jpe?g|png|webp)", re.I), re.compile(r"[?&]w(?:idth)?=(\d+)"))


def _too_small(u: str) -> bool:
    for rx in _SIZE_HINTS:
        m = rx.search(u)
        if m and int(m.group(1)) < 400:
            return True
    return False


def _host_ok(url: str, hosts) -> bool:
    try:
        h = (urllib.parse.urlparse(url).hostname or "").lower()
    except ValueError:
        return False
    return any(h == x or h.endswith("." + x) for x in hosts)


def _img_key(u: str) -> str:
    p = urllib.parse.urlparse(u).path
    stem = p.rsplit("/", 1)[-1]
    stem = re.sub(r"\.(jpe?g|png|webp)$", "", stem, flags=re.I)
    stem = re.sub(r"_(\d+x\d+|square|vertical|horizontal)(_\d+)?$", "", stem)  # ABC: cùng ảnh nhiều khung cắt
    stem = re.sub(r"-(superJumbo|jumbo|articleLarge|articleInline|popup|videoSixteenByNine\w*|threeByTwo\w*|mediumThreeByTwo\w*|square\w*|thumb\w*|facebookJumbo|googleFourByThree|master\d+|mobileMasterAt3x|blog\d+)$", "", stem)
    return stem.lower()


def article_images(link: str, seed: list[str] | None = None, limit: int = 10) -> dict:
    """Địa chỉ ảnh trong bài (og:image, JSON-LD, <img>/<source srcset>) — KHÔNG tải ảnh, không lưu gì."""
    found: list[tuple[str, str]] = [(u, "") for u in (seed or [])]
    err = ""
    if link and _host_ok(link, ARTICLE_HOSTS):
        try:
            page = _fetch(link, timeout=12, limit=3_000_000).decode("utf-8", "replace")
            for m in re.finditer(r'<meta[^>]+(?:property|name)="(?:og:image|twitter:image)(?::src)?"[^>]+content="([^"]+)"', page):
                found.append((html.unescape(m.group(1)), ""))
            for m in re.finditer(r'"(?:url|contentUrl)"\s*:\s*"(https:[^"]+?\.(?:jpe?g|png|webp)[^"]*)"', page):
                found.append((m.group(1).replace("\\/", "/").replace("\\u002F", "/"), ""))
            # <img> chỉ trong thân bài (<article> hoặc <main>) — tránh ảnh "tin khác" ở cột bên/cuối trang
            body = page
            for a_tag, b_tag in (("<article", "</article>"), ("<main", "</main>")):
                i, j = page.find(a_tag), page.rfind(b_tag)
                if 0 <= i < j:
                    body = page[i:j]
                    break
            for m in re.finditer(r"<img\b([^>]+)>", body):
                a = m.group(1)
                alt = re.search(r'\balt="([^"]*)"', a)
                srcset = re.search(r'\bsrcset="([^"]+)"', a)
                cand = ""
                if srcset:  # lấy cỡ lớn nhất
                    parts = [p.strip().split(" ") for p in html.unescape(srcset.group(1)).split(",") if p.strip()]
                    parts = [(p[0], int(re.sub(r"\D", "", p[1]) or 0) if len(p) > 1 else 0) for p in parts]
                    cand = max(parts, key=lambda p: p[1])[0] if parts else ""
                if not cand:
                    s = re.search(r'\b(?:data-src|src)="([^"]+)"', a)
                    cand = html.unescape(s.group(1)) if s else ""
                if cand:
                    found.append((cand, _clean(alt.group(1)) if alt else ""))
        except Exception as e:  # noqa: BLE001 — báo chặn/hết giờ → vẫn trả ảnh từ RSS
            err = str(e)[:160]
    out, seen = [], set()
    for u, alt in found:
        if u.startswith("//"):
            u = "https:" + u
        if not u.startswith("https://") or _IMG_BAD.search(u) or _too_small(u) or u.lower().split("?")[0].endswith((".svg", ".gif")):
            continue
        if not (_IMG_EXT.search(u) or _host_ok(u, _IMG_HOSTS)):
            continue
        k = _img_key(u)
        if not k or k in seen:
            continue
        seen.add(k)
        out.append({"url": u, "alt": alt})
        if len(out) >= limit:
            break
    return {"images": out, "error": err}


if __name__ == "__main__":
    d = collect()
    for c in d["items"][:30]:
        print(f"{c['sortScore']:5.1f} {'*' if c.get('top') else ' '} {'+'.join(c['sources']):16} {','.join(c['topics']) or '-':28} {c['title'][:80]}")
    print(d["errors"])
