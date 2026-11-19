"""Ảnh THẬT có giấy phép cho video (tin tức…): tìm trên Openverse + Wikimedia Commons — CẦN MẠNG.

Quy tắc (người dùng duyệt 2026-11-13):
- CHỈ nhận CC0, phạm vi công cộng (PDM / Public domain) và CC BY (mọi phiên bản). LOẠI CC BY-SA, NC, ND và ảnh không rõ giấy phép.
- Không tải ảnh trước khi người dùng CHỌN ở bước duyệt (--auto chỉ dùng ảnh khi config images.auto_pick = true).
- Ghi tác giả + giấy phép + nguồn trên hình (dòng chú thích) và trong report.md / seo.json.
- Không dùng ảnh chân dung người thật nhận diện được (Claude chỉ tìm cảnh/vật/địa điểm; người dùng kiểm khi chọn).
Không gửi thông tin cá nhân: User-Agent chung, chỉ gửi từ khóa tìm kiếm.
"""
from __future__ import annotations

import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

UA = "WocaVideoStudio/1.0 (local video tool; image license lookup)"
ALLOWED = ("cc0", "pdm", "by")
# giãn nhịp gọi theo máy chủ — dùng chung giữa các tin chạy song song (mỗi tin là một tiến trình riêng)
MIN_GAP = {"commons.wikimedia.org": 1.5, "api.openverse.org": 1.0, "upload.wikimedia.org": 0.7}
RETRY_CODES = {429, 500, 502, 503, 504}
CACHE_DAYS = 7


def _pace(host: str) -> None:
    """Chờ đủ khoảng cách tối thiểu kể từ lần gọi trước tới cùng máy chủ (dấu thời gian lưu ở thư mục tạm, khóa file)."""
    gap = MIN_GAP.get(host, 0.0)
    if not gap:
        return
    import os
    import tempfile
    import time

    stamp = Path(tempfile.gettempdir()) / f"wocanews-pace-{host}.ts"
    lock = stamp.with_suffix(".lock")
    t0 = time.time()
    while True:  # khóa đơn giản: tạo file độc quyền (an toàn giữa nhiều tiến trình trên Windows)
        try:
            fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            break
        except FileExistsError:
            if time.time() - t0 > 30 or time.time() - lock.stat().st_mtime > 30:  # khóa kẹt → bỏ
                lock.unlink(missing_ok=True)
            time.sleep(0.1)
        except OSError:
            time.sleep(0.1)
    try:
        last = float(stamp.read_text() or 0) if stamp.exists() else 0.0
        wait = last + gap - time.time()
        if wait > 0:
            time.sleep(min(wait, gap))
        stamp.write_text(str(time.time()))
    finally:
        os.close(fd)
        lock.unlink(missing_ok=True)


def _open(url: str, timeout: int, accept: str | None = None, tries: int = 4) -> bytes:
    """GET có thử lại: 429/5xx/hết giờ → chờ (theo Retry-After, tối đa 20 s; không có thì 2, 5, 10 s) rồi thử lại."""
    import time
    import urllib.error

    host = urllib.parse.urlsplit(url).hostname or ""
    headers = {"User-Agent": UA} | ({"Accept": accept} if accept else {})
    for k in range(tries):
        _pace(host)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=timeout) as r:  # noqa: S310
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in RETRY_CODES or k == tries - 1:
                raise
            ra = e.headers.get("Retry-After") if e.headers else None
            delay = float(ra) if ra and ra.strip().isdigit() else (2, 5, 10)[min(k, 2)]
            if delay > 30:  # máy chủ bảo chờ lâu (bị chặn tạm) → thôi, đừng thử dồn dập làm chặn lâu hơn
                raise
        except (TimeoutError, urllib.error.URLError, ConnectionError):
            if k == tries - 1:
                raise
            delay = (2, 5, 10)[min(k, 2)]
        print(f"  ↻ {host}: bận/quá hạn — thử lại sau {min(delay, 20):.0f} s ({k + 2}/{tries})", flush=True)
        time.sleep(min(delay, 20))
    raise RuntimeError("không tải được")  # không tới đây


def _get(url: str, timeout: int = 25) -> dict:
    return json.loads(_open(url, timeout, "application/json").decode("utf-8"))


def _clean(html: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


def search_openverse(q: str, n: int = 4) -> list[dict]:
    url = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(
        {"q": q, "license": ",".join(ALLOWED), "page_size": n * 2, "mature": "false", "aspect_ratio": "wide,square,tall"})
    out = []
    for r in json.loads(_open(url, 15, "application/json", tries=2).decode("utf-8")).get("results", []):
        lic = (r.get("license") or "").lower()
        if lic not in ALLOWED:
            continue
        out.append({"src": "Openverse", "provider": r.get("source") or r.get("provider") or "", "title": r.get("title") or "",
                    "url": r.get("url"), "thumb": r.get("thumbnail") or r.get("url"), "creator": r.get("creator") or "không rõ",
                    "license": "CC0" if lic == "cc0" else "Phạm vi công cộng" if lic == "pdm" else f"CC BY {r.get('license_version') or ''}".strip(),
                    "license_url": r.get("license_url") or "", "page": r.get("foreign_landing_url") or "", "w": r.get("width"), "h": r.get("height")})
        if len(out) >= n:
            break
    return out


def search_commons(q: str, n: int = 4) -> list[dict]:
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6, "gsrsearch": f"filetype:bitmap {q}", "gsrlimit": n * 3,
        "prop": "imageinfo", "iiprop": "url|extmetadata|size", "iiurlwidth": 1280})  # cỡ CHUẨN của Wikimedia (cỡ khác bị giới hạn 429)
    pages = (_get(url).get("query") or {}).get("pages", {})
    out = []
    for p in sorted(pages.values(), key=lambda x: x.get("index", 0)):
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata") or {}
        name = _clean((md.get("LicenseShortName") or {}).get("value", ""))
        low = name.lower()
        if "sa" in re.split(r"[\s\-]+", low) or "nc" in low or "nd" in low:
            continue  # loại CC BY-SA / NC / ND
        if low.startswith("cc0"):
            lic = "CC0"
        elif "public domain" in low or low == "pd" or low.startswith("pd-"):
            lic = "Phạm vi công cộng"
        elif re.match(r"^cc[ -]by[ -]?\d", low) or low == "cc by":
            lic = name.replace("-", " ").upper().replace("CC BY", "CC BY")
        else:
            continue
        out.append({"src": "Wikimedia Commons", "provider": "commons", "title": p.get("title", "").replace("File:", ""),
                    "url": ii.get("thumburl") or ii.get("url"),
                    "thumb": re.sub(r"/\d+px-", "/330px-", ii.get("thumburl") or ii.get("url") or ""),
                    "creator": _clean((md.get("Artist") or {}).get("value", "")) or "không rõ", "license": lic,
                    "license_url": _clean((md.get("LicenseUrl") or {}).get("value", "")), "page": ii.get("descriptionurl") or "",
                    "w": ii.get("thumbwidth") or ii.get("width"), "h": ii.get("thumbheight") or ii.get("height")})
        if len(out) >= n:
            break
    return out


def candidates(q: str, n: int = 4) -> tuple[list[dict], list[str]]:
    """Tối đa n ảnh (Commons trước — mô tả nguồn rõ hơn, rồi Openverse). Trả (ảnh, lỗi).
    Kết quả mỗi nguồn lưu đệm 7 ngày (project/_cache_anh) — chạy lại / nhiều tin cùng chủ đề không gọi lại máy chủ."""
    import hashlib
    import time

    cache = Path(__file__).resolve().parent.parent / "project" / "_cache_anh"
    res, errs = [], []
    for fn in (search_commons, search_openverse):
        if len({r["url"] for r in res if r.get("url")}) >= n:
            break  # Commons đã đủ ảnh → khỏi gọi Openverse (hay quá tải, chậm)
        cf = cache / f"{fn.__name__}-{hashlib.sha1(f'{q.lower().strip()}|{n}'.encode()).hexdigest()[:16]}.json"
        if cf.exists() and time.time() - cf.stat().st_mtime < CACHE_DAYS * 86400:
            try:
                res += json.loads(cf.read_text(encoding="utf-8"))
                continue
            except Exception:  # noqa: BLE001
                pass
        try:
            got = fn(q, n)
            res += got
            cache.mkdir(parents=True, exist_ok=True)
            cf.write_text(json.dumps(got, ensure_ascii=False), encoding="utf-8")
        except Exception as e:  # noqa: BLE001
            errs.append(f"{fn.__name__}: {e}")
    seen, out = set(), []
    for r in res:
        if r["url"] and r["url"] not in seen:
            seen.add(r["url"])
            out.append(r)
    # một nguồn lỗi nhưng vẫn đủ ảnh từ nguồn kia → không báo lỗi (tránh cảnh báo thừa)
    return out[:n], (errs if len(out) < min(2, n) else [])


def credit(c: dict) -> str:
    """Dòng ghi nguồn ngắn hiện trên hình."""
    who = c.get("creator") or "không rõ"
    return f"Ảnh: {who[:40]} · {c.get('src')} · {c.get('license')}"


WM_SIZES = (250, 330, 500, 960, 1280, 1920)  # cỡ ảnh thu nhỏ chuẩn của Wikimedia (https://w.wiki/GHai)


def std_url(url: str) -> str:
    """Ảnh thu nhỏ Wikimedia cỡ lạ (vd 1600px — kết quả tìm cũ) → cỡ chuẩn 1280px để không bị chặn 429."""
    m = re.search(r"/(\d+)px-", url or "")
    if "upload.wikimedia.org" in (url or "") and m and int(m.group(1)) not in WM_SIZES:
        return url.replace(m.group(0), "/1280px-")
    return url


def download(c: dict, dst: Path) -> Path:
    dst.parent.mkdir(parents=True, exist_ok=True)
    data = _open(std_url(c["url"]), 60)
    if len(data) > 25 * 1024 * 1024:
        raise RuntimeError("ảnh quá lớn (> 25 MB)")
    dst.write_bytes(data)
    dst.with_suffix(".license.json").write_text(json.dumps(c, ensure_ascii=False, indent=2), encoding="utf-8")
    return dst
