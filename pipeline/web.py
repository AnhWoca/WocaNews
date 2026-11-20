"""Giao diện web (giai đoạn 3): API + file tĩnh. Chỉ lắng nghe 127.0.0.1.

Chạy: anhwoca ui   (mở http://127.0.0.1:5678)
"""
from __future__ import annotations

import mimetypes
mimetypes.add_type("application/manifest+json", ".webmanifest")
import json
import os
import re
import shutil
import subprocess
import threading
import time
import uuid
from pathlib import Path

from fastapi import Body, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from .config import ROOT, load_config, output_dir, project_dir
from .media import duration as media_duration
from .settings import ACTIONS, EMOTIONS, ROLES, SETTINGS

cfg = load_config()
app = FastAPI(title="WocaNews")
WEB_DIST = ROOT / "studio" / "web" / "dist"
NAME_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,60}$")
STYLES = ["cutout", "kawaii", "mascot"]

# ------------------------------------------------------------------ truy cập qua mạng LAN
# Máy chủ (127.0.0.1) vào thẳng. Máy khác trong mạng nội bộ phải có MÃ TRUY CẬP (giao diện chạy được lệnh,
# tạo/xóa dự án) — mã lưu ở project/_lan_key.txt, nhập một lần thì trình duyệt nhớ (cookie). Đổi mã: xóa file đó.
LAN_COOKIE = "woca_key"
ONLINE_ON = False  # bật bởi `anhwoca ui --online` (chay_web_online.bat): cho phép truy cập qua đường hầm/proxy, cần mã online
LOCAL_HOSTS = {"127.0.0.1", "::1", "localhost", "testclient"}


def lan_key() -> str:
    import secrets

    f = cfg.path("projects") / "_lan_key.txt"
    if f.exists() and f.read_text(encoding="utf-8").strip():
        return f.read_text(encoding="utf-8").strip()
    abc = "abcdefghjkmnpqrstuvwxyz23456789"  # bỏ ký tự dễ nhầm (i, l, o, 0, 1)
    key = "".join(secrets.choice(abc) for _ in range(4)) + "-" + "".join(secrets.choice(abc) for _ in range(4))
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(key, encoding="utf-8")
    return key


# Yêu cầu đi qua đường hầm/proxy (Cloudflare Tunnel, proxy ở máy khác…) mang các tiêu đề này → là người dùng TỪ INTERNET,
# kể cả khi kết nối tới từ 127.0.0.1 (đường hầm chạy trên chính máy này) → KHÔNG được coi là "máy chủ".
PROXY_HEADERS = ("cf-connecting-ip", "x-forwarded-for", "forwarded", "x-real-ip", "cf-ray")
ONLINE_COOKIE = "woca_online"


def is_proxied(request: Request) -> bool:
    return any(h in request.headers for h in PROXY_HEADERS)


def is_local(request: Request) -> bool:
    return (request.client.host if request.client else "") in LOCAL_HOSTS and not is_proxied(request)


def client_ip(request: Request) -> str:
    """IP người truy cập: qua đường hầm/proxy chạy trên máy này → lấy IP thật từ tiêu đề; còn lại = IP kết nối."""
    host = request.client.host if request.client else ""
    if host in LOCAL_HOSTS:  # chỉ tin tiêu đề khi kết nối tới từ chính máy này (đường hầm cloudflared)
        v = request.headers.get("cf-connecting-ip") or (request.headers.get("x-forwarded-for") or "").split(",")[0]
        if v.strip():
            return v.strip()
    return host


def online_key() -> str:
    """Mã truy cập TỪ INTERNET (dài hơn mã LAN: 16 ký tự ≈ 10^23 khả năng) — project/_online_key.txt."""
    import secrets

    f = cfg.path("projects") / "_online_key.txt"
    if f.exists() and f.read_text(encoding="utf-8").strip():
        return f.read_text(encoding="utf-8").strip()
    abc = "abcdefghjkmnpqrstuvwxyz23456789"
    key = "-".join("".join(secrets.choice(abc) for _ in range(4)) for _ in range(4))
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(key, encoding="utf-8")
    return key


# chống dò mã: mỗi IP sai 5 lần trong 15 phút → khóa IP đó 30 phút; toàn máy sai 30 lần/giờ → khóa mọi lần nhập 1 giờ
_fails: dict[str, list[float]] = {}
_blocked: dict[str, float] = {}


def _locked_out(ip: str) -> float:
    now = time.time()
    return max(_blocked.get(ip, 0), _blocked.get("*", 0)) - now


def _note_fail(ip: str) -> None:
    now = time.time()
    for k, win, lim, block in ((ip, 900, 5, 1800), ("*", 3600, 30, 3600)):
        xs = [t for t in _fails.get(k, []) if now - t < win] + [now]
        _fails[k] = xs
        if len(xs) >= lim:
            _blocked[k] = now + block
            _fails[k] = []


LOGIN_PAGE = """<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>WocaNews — mã truy cập</title><link rel="icon" href="/favicon.ico">
<style>body{{margin:0;min-height:100vh;display:grid;place-items:center;background:#0d1018;font-family:system-ui,sans-serif;color:#eef0f6}}
form{{background:#151a26;padding:28px 30px;border-radius:18px;width:min(360px,88vw);display:flex;flex-direction:column;gap:14px;box-shadow:0 10px 40px #0008}}
h1{{margin:0;font-size:20px}}p{{margin:0;color:#8b93a8;font-size:13.5px;line-height:1.5}}
input{{height:44px;border-radius:10px;border:1px solid #262d3e;background:#0d1018;color:#fff;font-size:18px;padding:0 12px;letter-spacing:2px}}
button{{height:44px;border:0;border-radius:10px;background:#ff5a36;color:#fff;font-weight:700;font-size:15px;cursor:pointer}}.err{{color:#ff8a7a}}</style>
<form method="get" action="/"><h1>WocaNews</h1><p>Nhập <b>mã truy cập</b> hiện trong cửa sổ <i>chay-web.bat</i> (mạng nội bộ) hoặc <i>chay_web_online.bat</i> (từ internet) trên máy chủ.</p>
{err}<input name="key" placeholder="vd: abcd-2345" autofocus autocomplete="off"><button>Vào Studio</button></form></html>"""


@app.middleware("http")
async def lan_guard(request: Request, call_next):
    import hmac

    if is_local(request):
        return await call_next(request)
    online = is_proxied(request)  # từ internet (qua đường hầm/proxy) → mã dài riêng, cookie riêng
    if online and not ONLINE_ON:
        return HTMLResponse("WocaNews chưa bật truy cập từ internet (chạy chay_web_online.bat).", status_code=403)
    key = online_key() if online else lan_key()
    cookie = ONLINE_COOKIE if online else LAN_COOKIE
    ip = client_ip(request)
    q = request.query_params.get("key", "").strip().lower()
    if q:
        wait = _locked_out(ip)
        if wait > 0:
            return HTMLResponse(LOGIN_PAGE.format(err=f'<p class="err">Nhập sai quá nhiều lần — thử lại sau {int(wait // 60) + 1} phút.</p>'),
                                status_code=429)
        if hmac.compare_digest(q, key):  # đúng mã: nhớ bằng cookie rồi bỏ ?key khỏi địa chỉ
            resp = RedirectResponse(request.url.path or "/", status_code=303)
            https = online or request.url.scheme == "https"
            resp.set_cookie(cookie, key, max_age=(30 if online else 365) * 86400, httponly=True, samesite="lax", secure=https)
            return resp
        _note_fail(ip)
        import asyncio

        await asyncio.sleep(1.5)  # chậm lại khi đoán sai
        return HTMLResponse(LOGIN_PAGE.format(err='<p class="err">Sai mã truy cập — thử lại.</p>'), status_code=401)
    if hmac.compare_digest(request.cookies.get(cookie, ""), key):
        return await call_next(request)
    if request.url.path.startswith("/api/"):
        return JSONResponse({"detail": "Cần mã truy cập (mở lại trang chủ để nhập)."}, status_code=401)
    if request.url.path.startswith(("/favicon", "/logo", "/apple-touch", "/icon-", "/manifest.webmanifest", "/sw.js")) or (
            not online and request.url.path.startswith(("/ca.crt", "/dien-thoai"))):
        return await call_next(request)
    return HTMLResponse(LOGIN_PAGE.format(err=""), status_code=401)


def _local_only(request: Request, what: str) -> None:
    if not is_local(request):
        raise HTTPException(403, f"{what} chỉ dùng được trên máy chủ (máy chạy chay-web.bat).")


# ------------------------------------------------------------------ jobs
JOBS: dict[str, dict] = {}
_lock = threading.Lock()


# Các công đoạn (dòng "• ..." pipeline in ra) và trọng số thời gian ước lượng của từng công đoạn
STAGES = {
    "real_analyze:tin-tuc": [("Chép lời video", 0.15), ("Lấy khung hình", 0.05), ("CẦN MẠNG", 0.8)],
    "real_localize": [("Claude", 1.0)],
    "real_preview:tin-tuc": [("Đọc kịch bản", 0.6), ("Căn mốc chữ", 0.3), ("Trộn giọng", 0.1)],
    "real_build:tin-tuc": [("Đọc kịch bản", 0.3), ("Căn mốc chữ", 0.15), ("Trộn giọng", 0.05), ("Render", 0.45), ("Thumbnail", 0.05)],
}
STATS_FILE = cfg.path("projects") / "_job_stats.json"
ANSI = re.compile(r'\x1b\[[0-9;]*[A-Za-z]')


def _stats() -> dict:
    try:
        return json.loads(STATS_FILE.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return {}


def _expected(kind: str) -> float | None:
    xs = _stats().get(kind, [])
    return sum(xs) / len(xs) if xs else None


def _record(kind: str, secs: float) -> None:
    st = _stats()
    st[kind] = (st.get(kind, []) + [round(secs, 1)])[-6:]
    STATS_FILE.write_text(json.dumps(st), encoding="utf-8")


def _progress(job: dict, line: str, kind: str) -> None:
    """Cập nhật công đoạn + tỉ lệ hoàn thành từ một dòng nhật ký của việc con `kind`."""
    stages = STAGES.get(kind)
    if not stages:
        return
    t = line.strip()
    for i, (label, _) in enumerate(stages):
        if t.startswith("•") and label in t:
            job["stage_idx"], job["sub"] = i, 0.0
            job["stage"] = job.get("stage_prefix", "") + t.lstrip("• ").rstrip(".")
            job.pop("remaining", None)
    i = job.get("stage_idx", -1)
    if i < 0:
        return
    label = stages[i][0]
    total = job.get("cur_lines") or job["meta"].get("lines") or 0
    if label == "Đọc thoại" and total and re.match(r"^l\w*\s", t):
        job["sub"] = min(1.0, job.get("sub", 0) + 1 / total)
    m = re.search(r"Rendered\s+(\d+)\s*/\s*(\d+)", t)
    if label == "Render" and m:
        job["sub"] = int(m.group(1)) / max(1, int(m.group(2)))
        r = re.search(r"time remaining:\s*(?:(\d+)m\s*)?(\d+)s", t)
        if r:  # Remotion tự ước tính thời gian còn lại của công đoạn render
            job["remaining"] = int(r.group(1) or 0) * 60 + int(r.group(2))
            job["remaining_at"] = time.time()
    inner = sum(w for _, w in stages[:i]) + stages[i][1] * job.get("sub", 0)
    job["progress"] = round(min(0.99, job.get("chain_base", 0) + job.get("chain_w", 1) * inner), 3)


PROG_LINE = re.compile(r"^(Rendered\s+\d+/\d+|Bundling\s+\d+%|Encoded\s+\d+/\d+)")


LIMIT_RE = re.compile(r"HẾT LƯỢT CLAUDE|usage limit|rate limit|hit your limit|limit reached", re.I)


def _log(job: dict, line: str) -> None:
    if LIMIT_RE.search(line):
        job["claudeLimit"] = True
    with _lock:
        a = PROG_LINE.search(line)
        b = PROG_LINE.search(job["log"][-1]) if job["log"] else None
        if a and b and a.group(1).split()[0] == b.group(1).split()[0]:
            job["log"][-1] = line.rstrip()  # gộp các dòng tiến độ (render/bundling) thành một
        else:
            job["log"].append(line.rstrip())
        job["log"] = job["log"][-500:]


def _exec(job: dict, cmd: list[str], kind: str) -> int:
    """Chạy một lệnh con, đẩy nhật ký + tiến độ vào `job`. Trả mã thoát."""
    p = subprocess.Popen(
        cmd, cwd=ROOT, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8",
        errors="replace", env={**os.environ, "PYTHONIOENCODING": "utf-8"},
    )
    job["pid"] = p.pid
    for raw in p.stdout:  # type: ignore[union-attr]
        # Remotion in tiến độ bằng ký tự CR trên cùng một dòng
        for line in ANSI.sub("", raw).replace(chr(13), chr(10)).split(chr(10)):
            if re.search(r"UserWarning|warnings\.warn|^\s*$", line):
                continue
            with _lock:
                _progress(job, line, kind)
            _log(job, line)
    p.wait()
    return p.returncode


def _stat_key(kind: str, lines: int) -> str:
    return kind + (f"_{lines // 5}" if kind == "build" else "")


def _finish(job: dict) -> None:
    job["ended"] = time.time()
    secs = job["ended"] - job["started"]
    if job["status"] == "done":
        job["progress"] = 1.0
        if job["kind"] != "auto" and not job["meta"].get("steps"):
            _record(job["meta"].get("stage_kind") or _stat_key(job["kind"], job["meta"].get("lines", 0)), secs)
    # lịch sử thời gian của dự án (để cột trái hiện tổng thời gian đã tốn)
    try:
        hist = project_dir(cfg, job["name"]) / "jobs.jsonl"
        hist.parent.mkdir(parents=True, exist_ok=True)
        with hist.open("a", encoding="utf-8") as f:
            f.write(json.dumps({"id": job["id"], "kind": job["kind"], "status": job["status"], "started": job["started"],
                                "ended": job["ended"], "secs": round(secs, 1), "meta": job["meta"]}, ensure_ascii=False) + "\n")
    except Exception:  # noqa: BLE001
        pass


def _run_job(job: dict, cmd: list[str]) -> None:
    job["status"] = "running"
    sk = job["meta"].get("stage_kind")
    job["expected"] = (_expected(sk) if sk else None) or _expected(_stat_key(job["kind"], job["meta"].get("lines", 0))) or _expected(job["kind"])
    try:
        rc = _exec(job, cmd, sk or job["kind"])
        job["returncode"] = rc
        job["status"] = "done" if rc == 0 else "error"
    except Exception as e:  # noqa: BLE001
        _log(job, f"LỖI: {e}")
        job["status"] = "error"
    _finish(job)


def _run_seq(job: dict) -> None:
    """Chạy lần lượt nhiều lệnh (vd học từ vựng tự động: soạn bảng từ → dựng video). Tiến độ chia theo trọng số."""
    steps = job["meta"]["steps"]
    job["status"] = "running"
    job["expected"] = sum(_expected(k) or d for _, _, k, d, _ in steps)
    tot = sum(w for *_, w in steps)
    base, ok = 0.0, True
    try:
        for i, (label, cmd, kind, _d, w) in enumerate(steps, 1):
            job["chain_base"], job["chain_w"] = base / tot, w / tot
            job["stage_prefix"] = f"Bước {i}/{len(steps)} · "
            job["stage"], job["stage_idx"] = f"Bước {i}/{len(steps)} · {label}", -1
            _log(job, f"===== {job['stage']} =====")
            if _exec(job, cmd, kind) != 0:
                ok = False
                _log(job, f"Dừng ở: {label}")
                break
            base += w
        job["status"] = "done" if ok else "error"
    except Exception as e:  # noqa: BLE001
        _log(job, f"LỖI: {e}")
        job["status"] = "error"
    job["stage_prefix"] = ""
    _finish(job)


def start_job(kind: str, name: str, cmd: list[str] | None, meta: dict | None = None) -> dict:
    for j in JOBS.values():
        if j["name"] == name and j["status"] in ("queued", "running") and kind != "claude":
            raise HTTPException(409, f"Dự án '{name}' đang chạy việc '{j['kind']}'. Đợi xong rồi thử lại.")
    jid = uuid.uuid4().hex[:8]
    job = {"id": jid, "kind": kind, "name": name, "status": "queued", "log": [], "started": time.time(), "meta": meta or {},
           "cmd": " ".join((cmd or [kind])[:6]), "progress": 0.0, "stage": "Đang khởi động…"}
    JOBS[jid] = job
    if cmd is None and job["meta"].get("steps"):
        target, args = _run_seq, (job,)
    else:
        target, args = _run_job, (job, cmd)
    threading.Thread(target=target, args=args, daemon=True).start()
    return job


def _history(name: str) -> list[dict]:
    hist = project_dir(cfg, name) / "jobs.jsonl"
    if not hist.exists():
        return []
    out = []
    for x in hist.read_text(encoding="utf-8").splitlines():
        try:
            out.append(json.loads(x))
        except Exception:  # noqa: BLE001
            pass
    return out


def anhwoca(*args: str) -> list[str]:
    return [str(ROOT / ".venv" / "Scripts" / "python.exe"), "-u", "-m", "pipeline", *args]  # -u: nhật ký hiện ngay


def _check_name(name: str) -> str:
    if not NAME_RE.match(name):
        raise HTTPException(400, "Tên dự án chỉ gồm chữ thường không dấu, số, '-' hoặc '_'.")
    return name


def _script_path(name: str) -> Path:
    return project_dir(cfg, _check_name(name)) / "script.json"


# ------------------------------------------------------------------ API
@app.get("/api/config")
def api_config(request: Request):
    countries = []
    for c in cfg.raw["countries"]:
        if c.get("enabled") is False:
            continue
        countries.append({
            "code": c["code"], "lang": c["lang"], "page": c.get("page", ""), "tts": c.get("tts_engine", "vieneu"),
            "cast": {k: {"label": v.get("label", k), "voice": v.get("voice"), "gender": v.get("gender")} for k, v in c.get("cast", {}).items()},
        })
    ref = cfg.path("reference_videos")
    videos = sorted(str(p) for p in ref.glob("*.mp4")) if ref.exists() else []
    return {
        "countries": countries, "styles": STYLES, "stockImages": bool((cfg.raw.get("images") or {}).get("enabled", True)), "voices": __import__("pipeline.voices", fromlist=["catalog"]).catalog(cfg), "settings": SETTINGS, "emotions": EMOTIONS, "actions": ACTIONS, "roles": ROLES,
        "brand": cfg.brand, "referenceVideos": videos, "claude": shutil.which("claude") is not None,
        "props": ["fridge", "box"],
        "local": is_local(request),  # False = máy khác trong LAN: dùng "Tải file lên" thay hộp chọn file
    }


@app.get("/api/projects")
def api_projects():
    out = [x for x in (_project_summary(d) for d in sorted(cfg.path("projects").iterdir()) if d.is_dir() and d.name != "vendor") if x]
    # dự án mới đang phân tích (chưa có script.json) vẫn hiện để theo dõi tiến độ
    have = {o["name"] for o in out}
    for j in JOBS.values():
        if j["name"] not in have and j["status"] in ("queued", "running"):
            have.add(j["name"])
            # loại dự án lấy theo việc đang chạy (dự án mới chưa có project.json): từ vựng / quay thật · thu âm · tin tức / làm lại
            kind = j["kind"]
            ptype = j["meta"].get("type") or "tin-tuc"
            out.append({"name": j["name"], "type": ptype, "title": j["meta"].get("topic") or j["meta"].get("title") or j["name"],
                        "countries": {}, "mtime": j["started"], "totalSecs": 0, "jobCount": 0,
                        "videos": 0, "running": {"kind": j["kind"], "started": j["started"], "progress": j.get("progress", 0)}})
    return sorted(out, key=lambda x: -x["mtime"])


@app.post("/api/jobs")
def api_job(body: dict = Body(...)):
    job = _api_job(body)
    if isinstance(job, dict) and "id" in job and job["id"] in JOBS:
        JOBS[job["id"]]["body"] = dict(body)
    return job


@app.post("/api/jobs/{jid}/retry")
def api_job_retry(jid: str):
    """Chạy lại một việc (vd sau khi đổi sang tài khoản Claude khác vì hết lượt)."""
    if jid not in JOBS or not JOBS[jid].get("body"):
        raise HTTPException(404, "Không có việc này để chạy lại")
    return api_job(dict(JOBS[jid]["body"]))


# ------------------------------------------------------------------ tài khoản Claude (lệnh chính thức của Claude Code)
_acct_cache: dict = {}


@app.get("/api/claude")
def api_claude(fresh: bool = False):
    from . import claude_acct as CA

    if fresh or not _acct_cache or time.time() - _acct_cache.get("t", 0) > 60:
        _acct_cache.update({"t": time.time(), "status": CA.status()})
    st = _acct_cache["status"]
    u = CA.load_usage(cfg)
    if u and st.get("email") and u.get("email") and u["email"] != st["email"]:
        u = None  # mức dùng cũ của tài khoản khác
    return {**st, "usage": u}


@app.post("/api/claude/refresh")
def api_claude_refresh():
    from . import claude_acct as CA

    CA.probe(cfg)
    return api_claude(fresh=True)


@app.post("/api/claude/logout")
def api_claude_logout(request: Request):
    _local_only(request, "Đăng xuất Claude")
    from . import claude_acct as CA

    if any(j["status"] in ("queued", "running") for j in JOBS.values()):
        raise HTTPException(409, "Đang có việc chạy — đợi xong rồi đăng xuất.")
    r = CA.logout()
    _acct_cache.clear()
    return r


@app.post("/api/claude/login")
def api_claude_login(request: Request):
    _local_only(request, "Đăng nhập Claude (mở cửa sổ trên máy)")
    from . import claude_acct as CA

    _acct_cache.clear()
    return CA.login_window()


def _api_job(body: dict):
    kind = body.get("kind")
    if kind in ("real_analyze", "real_build", "real_preview", "real_localize", "real_ending"):
        return real_job(body)
    name = _check_name(body.get("name", ""))
    country = body.get("country", "vi")
    if kind == "claude":
        return start_job(kind, name, claude_cmd(name, body.get("stage", "free"), country, body.get("prompt", "")),
                         {"stage": body.get("stage"), "country": country})
    raise HTTPException(400, "kind không hợp lệ")


PICK_SCRIPT = r"""
import json, sys, tkinter as tk
from tkinter import filedialog
root = tk.Tk(); root.withdraw(); root.attributes("-topmost", True); root.update()
kind, initial = sys.argv[1], sys.argv[2]
if kind == "folder":
    p = filedialog.askdirectory(parent=root, initialdir=initial or None, title="Chọn thư mục")
elif kind == "audio":
    p = filedialog.askopenfilename(parent=root, initialdir=initial or None, title="Chọn file ghi âm",
        filetypes=[("Ghi âm", "*.mp3 *.wav *.m4a *.aac *.ogg *.flac"), ("Tất cả file", "*.*")])
else:
    p = filedialog.askopenfilename(parent=root, initialdir=initial or None, title="Chọn video tham khảo",
        filetypes=[("Video", "*.mp4 *.mov *.mkv *.webm *.m4v *.avi"), ("Tất cả file", "*.*")])
root.destroy()
sys.stdout.write(json.dumps(p or ""))
"""


@app.post("/api/pick")
def api_pick(request: Request, body: dict = Body(default={})):
    """Mở hộp thoại chọn file/thư mục của Windows ngay trên máy này (server chỉ chạy cục bộ), trả đường dẫn đầy đủ."""
    _local_only(request, "Hộp chọn file của Windows")
    kind = body.get("kind") if body.get("kind") in ("folder", "audio") else "file"
    cur = Path(body.get("current") or "")
    initial = str(cur if cur.is_dir() else cur.parent if cur.parent.is_dir() and str(cur) else cfg.path("reference_videos"))
    try:
        r = subprocess.run([str(ROOT / ".venv" / "Scripts" / "python.exe"), "-c", PICK_SCRIPT, kind, initial],
                           capture_output=True, text=True, encoding="utf-8", timeout=600)
        path = json.loads(r.stdout or '""')
    except Exception as e:  # noqa: BLE001
        raise HTTPException(500, f"Không mở được hộp thoại chọn file: {e}")
    return {"path": str(Path(path)) if path else ""}


UPLOAD_EXT = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v", ".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".opus", ".jpg", ".jpeg", ".png", ".webp"}


@app.post("/api/upload")
async def api_upload(request: Request, filename: str):
    """Tải một file video/ghi âm từ máy khác (hoặc máy này) lên input/uploads/ — dùng thay hộp chọn file khi truy cập qua LAN.
    Thân yêu cầu = nội dung file (không multipart), ghi dần ra đĩa; trả đường dẫn trên máy chủ."""
    import unicodedata

    stem, ext = Path(filename).stem, Path(filename).suffix.lower()
    if ext not in UPLOAD_EXT:
        raise HTTPException(400, f"Chỉ nhận video/ghi âm/ảnh ({', '.join(sorted(UPLOAD_EXT))}).")
    safe = unicodedata.normalize("NFD", stem.replace("đ", "d").replace("Đ", "D")).encode("ascii", "ignore").decode()
    safe = re.sub(r"[^A-Za-z0-9_-]+", "-", safe).strip("-")[:60] or "file"
    up = ROOT / "input" / "uploads"
    up.mkdir(parents=True, exist_ok=True)
    dst, k = up / f"{safe}{ext}", 1
    while dst.exists():
        dst, k = up / f"{safe}-{k}{ext}", k + 1
    tmp = dst.with_suffix(dst.suffix + ".part")
    n = 0
    try:
        with tmp.open("wb") as f:
            async for chunk in request.stream():
                n += len(chunk)
                if n > 8 * 1024**3:
                    raise HTTPException(413, "File quá lớn (tối đa 8 GB).")
                f.write(chunk)
        if n == 0:
            raise HTTPException(400, "File rỗng.")
        os.replace(tmp, dst)
    finally:
        tmp.unlink(missing_ok=True)
    return {"path": str(dst), "name": dst.name, "size": n}


HC_JOBS: dict[str, dict] = {}  # tạo hoạt cảnh từ mô tả (chạy nền, Claude)


@app.get("/api/hoatcanh")
def api_hoatcanh():
    """Thư Viện Hoạt Cảnh: 10 mẫu vẽ sẵn + hoạt cảnh tạo từ mô tả / tạo trong video (+ việc tạo đang chạy)."""
    from . import hoatcanh

    from . import boicanh

    its = hoatcanh.items(cfg)
    used = set(re.findall(r'"(s_[a-z0-9_]+)"', json.dumps([i.get("spec") for i in its], ensure_ascii=False)))
    scene_lib = {k: v["spec"] for k, v in boicanh.kept(cfg).items() if k in used}
    return {"items": its, "jobs": list(HC_JOBS.values())[-5:], "sceneLib": scene_lib}


@app.post("/api/hoatcanh/tao")
def api_hoatcanh_tao(body: dict = Body(...)):
    """Claude viết công thức hoạt cảnh từ mô tả (tốn lượt Claude) → chờ duyệt. Chạy nền; xem trạng thái ở /api/hoatcanh."""
    import threading

    desc = str(body.get("desc") or "").strip()[:600]
    if len(desc) < 4:
        raise HTTPException(400, "Mô tả hoạt cảnh quá ngắn.")
    if not shutil.which("claude"):
        raise HTTPException(400, "Cần Claude Code (lệnh claude) để tạo hoạt cảnh.")
    if any(j["status"] == "running" for j in HC_JOBS.values()):
        raise HTTPException(409, "Đang tạo một hoạt cảnh khác — đợi xong rồi thử lại.")
    jid = uuid.uuid4().hex[:8]
    HC_JOBS[jid] = {"id": jid, "desc": desc, "status": "running", "started": time.time(), "msg": ""}

    def work():
        p = subprocess.run(anhwoca("hoatcanh", "tao", desc), cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace",
                           env={**os.environ, "PYTHONIOENCODING": "utf-8", "WOCA_PROJECT": ""})
        out = (p.stdout or "") + (p.stderr or "")
        m = re.search(r"✓ Hoạt cảnh (c_[a-z0-9_]+)", out)
        HC_JOBS[jid].update({"status": "done" if p.returncode == 0 and m else "error", "id_new": m.group(1) if m else None,
                             "msg": out.strip().splitlines()[-1][:300] if out.strip() else "", "ended": time.time()})

    threading.Thread(target=work, daemon=True).start()
    return HC_JOBS[jid]


@app.post("/api/hoatcanh/{iid}")
def api_hoatcanh_set(iid: str, body: dict = Body(...)):
    from . import hoatcanh

    try:
        return hoatcanh.set_status(cfg, iid, str(body.get("status") or "kept"))
    except KeyError:
        raise HTTPException(404, "Không có hoạt cảnh này (mẫu vẽ sẵn không sửa/xóa được)") from None
    except ValueError as e:
        raise HTTPException(400, str(e)) from None


@app.get("/api/amthanh")
def api_amthanh():
    """Thư Viện Âm Thanh: hiệu ứng Kenney + nhạc FreePD (CC0) + danh sách ★ ưu tiên."""
    from . import amthanh

    return {"items": amthanh.scan(cfg)["items"], **amthanh.favs(cfg)}


@app.post("/api/amthanh/fav")
def api_amthanh_fav(body: dict = Body(...)):
    from . import amthanh

    iid = str(body.get("id") or "")
    if not amthanh.path_of(cfg, iid):
        raise HTTPException(404, "Không có âm thanh này")
    return amthanh.set_fav(cfg, iid, bool(body.get("on")))


@app.get("/api/usage-video")
def api_usage_video(name: str):
    """Mức dùng Claude của một tin (cả các bản ngôn ngữ) + ước tính số video / 100% khung 5 giờ."""
    from .claude_acct import video_usage

    return video_usage(cfg, _check_name(name)) or {}


@app.get("/api/safety")
def api_safety(name: str, lang: str | None = None):
    """Kiểm tra an toàn khi đăng (YouTube/Facebook/TikTok) — tính từ dữ liệu dự án, không gọi mạng."""
    from . import safety

    try:
        return safety.assess(cfg, _check_name(name), lang if lang in ("vi", "en") else None)
    except FileNotFoundError as e:
        raise HTTPException(404, str(e))


@app.post("/api/safety/skip-unknown")
def api_safety_skip(body: dict = Body(...)):
    """Bật/tắt "Không dùng ảnh chưa rõ quyền" cho dự án (dự án chính của cặp ngôn ngữ). Có hiệu lực từ lần dựng/xuất sau."""
    name = _check_name(str(body.get("name") or ""))
    pj = project_dir(cfg, name) / "project.json"
    if not pj.exists():
        raise HTTPException(404, "Không có dự án")
    proj = json.loads(pj.read_text(encoding="utf-8"))
    main = (proj.get("pair") or {}).get("main") or name
    mj = project_dir(cfg, main) / "project.json"
    mp = json.loads(mj.read_text(encoding="utf-8"))
    mp["skip_unknown_photos"] = bool(body.get("on"))
    mj.write_text(json.dumps(mp, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"ok": True, "skipUnknownPhotos": mp["skip_unknown_photos"]}


@app.get("/api/jobs")
def api_jobs(name: str | None = None):
    js = [j for j in JOBS.values() if not name or j["name"] == name]
    return [{k: v for k, v in j.items() if k != "log"} | {"last": j["log"][-1] if j["log"] else ""} for j in sorted(js, key=lambda j: -j["started"])[:20]]


@app.get("/api/jobs/{jid}")
def api_job_get(jid: str):
    if jid not in JOBS:
        raise HTTPException(404, "Không có việc này")
    return JOBS[jid]


# ------------------------------------------------------------------ skill & thư viện
SKILLS = [
    {"id": "tin-tuc", "name": "Tin tức – sự kiện", "short": "Tin tức", "desc": "Thu thập, kiểm chứng nguồn, kịch bản trung lập, ghi nguồn trên video (cần mạng).", "ready": True},
]


def _proj_type(pdir: Path) -> str | None:
    if (pdir / "project.json").exists():
        try:
            t = json.loads((pdir / "project.json").read_text(encoding="utf-8")).get("type")
            return t if t in REAL_CLI else None  # WocaNews chỉ hiện dự án tin tức
        except Exception:  # noqa: BLE001
            return None
    return None


def _project_summary(pdir: Path) -> dict | None:
    name = pdir.name
    kind = _proj_type(pdir)
    if not kind:
        return None
    hist = _history(name)
    running = next((j for j in JOBS.values() if j["name"] == name and j["status"] in ("queued", "running")), None)
    od = cfg.path("output") / name
    vids = list(od.glob("*/final*.mp4")) if od.exists() else []
    pj = json.loads((pdir / "project.json").read_text(encoding="utf-8"))
    countries = {pj.get("lang", "vi"): pj.get("status", "draft")}
    title, mt = (pj.get("topic") or pj.get("title") or name), (pdir / "project.json").stat().st_mtime
    return {"name": name, "type": kind, "title": title, "countries": countries,
            "mtime": max(mt, max((h["ended"] for h in hist), default=0)),
            "totalSecs": round(sum(h.get("secs", 0) for h in hist), 1), "jobCount": len(hist), "videos": len(vids),
            "running": {"kind": running["kind"], "started": running["started"], "progress": running.get("progress", 0)} if running else None}


_dur_cache: dict[str, tuple[float, float]] = {}


def _duration(p: Path) -> float:
    key = str(p)
    mt = p.stat().st_mtime
    if key in _dur_cache and _dur_cache[key][0] == mt:
        return _dur_cache[key][1]
    try:
        d = media_duration(p)
    except Exception:  # noqa: BLE001
        d = 0.0
    _dur_cache[key] = (mt, d)
    return d


@app.get("/api/skills")
def api_skills():
    return SKILLS


@app.get("/api/hinh")
def api_hinh():
    """Thư Viện Hình: hình vẽ bằng code gom từ video từ vựng (dùng làm hình dán cho skill khác)."""
    from . import hinh

    items = list(hinh.load(cfg).get("items", {}).values())
    items.sort(key=lambda x: ({"pending": 0, "kept": 1, "dropped": 2}.get(x.get("status"), 3), -x.get("added", 0), x["id"]))
    return {"items": items}


@app.post("/api/hinh/sync")
def api_hinh_sync():
    from . import hinh

    return hinh.harvest(cfg)


@app.post("/api/hinh/{iid}")
def api_hinh_set(iid: str, body: dict = Body(...)):
    from . import hinh

    try:
        return hinh.set_status(cfg, iid, body.get("status", "kept"), body.get("vi"))
    except KeyError:
        raise HTTPException(404, "Không có hình này") from None
    except ValueError as e:
        raise HTTPException(400, str(e)) from None


@app.get("/api/nguontin")
def api_nguontin(fresh: bool = False):
    """Tab Nguồn Tin: chủ đề nóng trong ngày (AP, CNN, NYT, NBC, ABC) — CẦN MẠNG; tự dịch tiếng Việt ở nền."""
    from . import nguontin

    try:
        return nguontin.load(cfg, fresh=fresh)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(502, f"Không tải được nguồn tin: {e}")


@app.post("/api/nguontin/dich")
def api_nguontin_dich(id: str):
    """Mở tin → dịch tóm tắt + tiêu đề các báo khác trong cụm (một lượt Claude nhỏ, có đệm)."""
    from . import nguontin

    item = nguontin.find(cfg, id)
    if not item:
        raise HTTPException(404, "Không thấy tin (danh sách đã làm mới?)")
    try:
        return nguontin.translate_item(cfg, item)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(502, f"Chưa dịch được: {e}")


@app.post("/api/nguontin/anh-mau")
def api_nguontin_anh_mau(body: dict = Body(...)):
    """Ảnh trong tin người dùng chọn làm ẢNH MẪU ĐỂ VẼ LẠI: tải về input/uploads/tin-<hash>.<ext> để Claude xem lúc
    research rồi vẽ lại cảnh bằng code (bối cảnh, hình dán, đoạn hoạt hình). Ảnh gốc KHÔNG bao giờ vào video
    (tintuc.save_ref_photos → project/<tên>/ref/, không vào user_photos) → không cần căn cứ quyền / nguồn.
    Chỉ nhận ảnh từ máy chủ ảnh / trang của các báo trong tab (5 báo quốc tế + 3 báo Việt), ≤ 25 MB, JPG/PNG/WEBP."""
    import hashlib
    import urllib.request

    from . import nguontin

    url = str(body.get("url") or "").strip()
    if not url.startswith("https://") or not nguontin._host_ok(url, nguontin._IMG_HOSTS + nguontin.ARTICLE_HOSTS):
        raise HTTPException(400, "Chỉ nhận ảnh từ các báo trong tab Nguồn Tin.")
    req = urllib.request.Request(url, headers={"User-Agent": nguontin.UA, "Accept": "image/jpeg,image/png,image/webp"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:  # noqa: S310 — tên miền đã kiểm
            data = r.read(25 * 1024**2 + 1)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(502, f"Không tải được ảnh: {e}")
    if len(data) > 25 * 1024**2:
        raise HTTPException(413, "Ảnh quá lớn (tối đa 25 MB).")
    ext = ".jpg" if data[:3] == b"\xff\xd8\xff" else ".png" if data[:8] == b"\x89PNG\r\n\x1a\n" else ".webp" if data[8:12] == b"WEBP" else ""
    if not ext:
        raise HTTPException(415, "Ảnh không phải JPG/PNG/WEBP.")
    up = ROOT / "input" / "uploads"
    up.mkdir(parents=True, exist_ok=True)
    dst = up / f"tin-{hashlib.sha1(url.encode()).hexdigest()[:12]}{ext}"
    dst.write_bytes(data)
    return {"path": str(dst), "name": dst.name, "url": url}


@app.get("/api/nguontin/anh")
def api_nguontin_anh(id: str):
    """Ảnh gợi ý cho một tin: CHỈ địa chỉ ảnh (RSS + trang bài của mọi báo trong cụm), đọc lúc mở tin, không lưu."""
    from concurrent.futures import ThreadPoolExecutor

    from . import nguontin

    data = nguontin.load(cfg)
    item = next((c for c in data["items"] if c["id"] == id), None)
    if not item:
        raise HTTPException(404, "Không thấy tin (danh sách đã làm mới?)")
    links = [item["link"]] + [r["link"] for r in item["related"]]
    links = [l for l in dict.fromkeys(links) if nguontin._host_ok(l, nguontin.ARTICLE_HOSTS)][:5]
    with ThreadPoolExecutor(max_workers=5) as ex:
        res = list(ex.map(lambda l: nguontin.article_images(l, limit=6), links))
    seed = nguontin.article_images("", seed=item.get("img") or [], limit=10)["images"]
    out, seen = [], set()
    # xen kẽ ảnh của từng báo để đa dạng
    pools = [seed] + [r["images"] for r in res]
    while len(out) < 10 and any(pools):
        for p in pools:
            if p:
                im = p.pop(0)
                k = nguontin._img_key(im["url"])
                if k not in seen:
                    seen.add(k)
                    out.append(im)
    return {"images": out[:10], "checked": len(links)}


@app.get("/api/library")
def api_library():
    """Mọi video đã hoàn thành: output/<dự án>/<nước>/final*.mp4."""
    items = []
    root = cfg.path("output")
    for v in root.glob("*/*/final*.mp4"):
        name, code = v.parent.parent.name, v.parent.name
        if name.startswith("_"):
            continue
        pdir = project_dir(cfg, name)
        kind = _proj_type(pdir)
        if not kind:
            continue  # WocaNews: chỉ video tin tức
        style = v.stem.split("_", 1)[1] if "_" in v.stem else None
        title, seo_title = name, ""
        seo = v.parent / "seo.txt"
        if seo.exists():
            txt = seo.read_text(encoding="utf-8")
            m = re.search(r"TIÊU ĐỀ:\s*\n(.+)", txt)
            seo_title = m.group(1).strip() if m else ""
        pj = json.loads((pdir / "project.json").read_text(encoding="utf-8"))
        title = pj.get("topic") or pj.get("title") or name
        style = style or pj.get("style")
        hist = _history(name)
        rel = v.relative_to(root).as_posix()
        cov = v.with_name("cover" + (v.stem[5:] if v.stem.startswith("final") else "") + ".jpg")
        tn = v.with_name("thumbnail" + (v.stem[5:] if v.stem.startswith("final") else "") + ".jpg")
        thumb = f"/out/{cov.relative_to(root).as_posix()}?v=" if cov.exists() else f"/api/thumb?f={rel}"
        group = (pj.get("pair") or {}).get("main") or name  # cùng 1 tin (bản chính + bản ngôn ngữ khác)
        items.append({"project": name, "group": group, "type": kind, "country": code, "style": style or "cutout", "file": rel,
                      "url": f"/out/{rel}", "thumb": thumb,
                      "thumbnail": f"/out/{tn.relative_to(root).as_posix()}" if tn.exists() else None,
                      "cover": f"/out/{cov.relative_to(root).as_posix()}" if cov.exists() else None, "title": title, "seoTitle": seo_title,
                      "duration": round(_duration(v), 1), "size": v.stat().st_size, "mtime": v.stat().st_mtime,
                      "totalSecs": round(sum(h.get("secs", 0) for h in hist), 1),
                      "report": f"/out/{v.parent.relative_to(root).as_posix()}/" + ("report.md" if "_" not in v.stem else f"report_{style}.md")})
    return sorted(items, key=lambda x: -x["mtime"])


# câu khai báo AI NGẮN cho mô tả (nhãn AI của nền tảng mới là phần chính — xem ghi chú từng nền tảng)
SHORT_AI = {"vi": "Có dùng AI hỗ trợ kịch bản và giọng đọc.", "en": "AI-assisted script and synthetic voice."}
DESC_MAX = 160  # ký tự — mô tả/chú thích ngắn gọn, xúc tích


def concise_desc(desc: str, sources: list, lang: str = "vi") -> tuple[str, str]:
    """Mô tả gọn để đăng: bỏ phần "Nguồn: …" trong mô tả (tách thành dòng riêng, chỉ nêu 2 nguồn đầu), giữ 1–2 câu đầu ≤ DESC_MAX ký tự
    (câu đầu quá dài thì cắt ở ranh giới từ + "…"). Trả (mô tả, dòng nguồn)."""
    lab = "Nguồn" if lang == "vi" else "Sources"
    m = re.search(r"\s*(Nguồn|Sources?)\s*:\s*(.+)$", desc or "", re.S | re.I)
    body = (desc[: m.start()] if m else desc or "").strip()
    names = [re.sub(r"\s*\(.*?\)", "", str((s or {}).get("name") or "")).strip() for s in sources if isinstance(s, dict)]
    if not names and m:
        names = [x.strip(" .") for x in re.split(r"[,;·]", m.group(2)) if x.strip(" .")]
    names = list(dict.fromkeys(n for n in names if n))
    more = len(names) - 2
    src = (f"{lab}: " + ", ".join(names[:2]) + ((f" và {more} nguồn khác" if lang == "vi" else f" + {more} more") if more > 0 else "")) if names else ""
    sents = re.split(r"(?<=[.!?…])\s+", body)
    out = ""
    for s_ in sents:
        if not out:
            out = s_
        elif len(out) + 1 + len(s_) <= DESC_MAX:
            out += " " + s_
        else:
            break
    if len(out) > DESC_MAX + 40:
        out = out[:DESC_MAX].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return out.strip(), src


def _seo_from_txt(p: Path) -> dict:
    """Đọc seo.txt (bản cũ chưa có seo.json): HOOK / TIÊU ĐỀ / MÔ TẢ / HASHTAG."""
    txt = p.read_text(encoding="utf-8") if p.exists() else ""
    sec: dict[str, list[str]] = {}
    cur = None
    for line in txt.splitlines():
        m = re.match(r"^([A-ZÀ-Ỹ][A-ZÀ-Ỹ ]+?)(?:\s*\(.*\))?:\s*$", line.strip())
        if m:
            cur = m.group(1).strip()
            sec[cur] = []
        elif cur:
            sec[cur].append(line)
    get = lambda k: "\n".join(sec.get(k, [])).strip()  # noqa: E731
    tags: dict[str, list[str]] = {}
    for line in sec.get("HASHTAG", []):
        m = re.match(r"^-\s*([^:]+):\s*(.*)$", line.strip())
        if m:
            tags[m.group(1).strip()] = re.findall(r"#[^\s#]+", m.group(2))
    return {"hook": get("HOOK"), "title": get("TIÊU ĐỀ"), "description": get("MÔ TẢ"), "caption": get("CAPTION"), "hashtags": tags}


@app.get("/api/library/post")
def api_library_post(f: str):
    """Nội dung để ĐĂNG video lên từng nền tảng (tiêu đề, mô tả, hashtag, thẻ, nhãn AI…), lấy từ seo.json / seo.txt."""
    from .seojson import ai_disclosure

    root = cfg.path("output").resolve()
    v = (root / f).resolve()
    if root not in v.parents or v.suffix != ".mp4" or not v.exists():
        raise HTTPException(404, "Không có video")
    name, code = v.parent.parent.name, v.parent.name
    kind = _proj_type(project_dir(cfg, name)) or "tin-tuc"
    sj = v.parent / "seo.json"
    seo = json.loads(sj.read_text(encoding="utf-8")) if sj.exists() else _seo_from_txt(v.parent / "seo.txt")
    if not seo.get("aiDisclosure"):
        seo["aiDisclosure"] = ai_disclosure("tin-tuc", code)
    raw = seo.get("hashtags") or {}
    tags: list[str] = []
    for x in (raw.values() if isinstance(raw, dict) else [raw]):
        for t in (x if isinstance(x, list) else re.findall(r"#[^\s#]+", str(x))):
            t = "#" + str(t).lstrip("#").strip()
            if len(t) > 1 and t.lower() not in {y.lower() for y in tags}:
                tags.append(t)
    title = (seo.get("title") or "").strip()
    desc_full = (seo.get("description") or seo.get("caption") or "").strip()
    lang_ = seo.get("lang") or code
    desc, src_line = concise_desc(desc_full, seo.get("sources") or [], lang_)
    question = (seo.get("question") or "").strip()
    ai = seo["aiDisclosure"]
    ai_line = SHORT_AI.get(lang_, SHORT_AI["en"]) if ai.get("platforms", {}).get("youtube", {}).get("label") else ai.get("descriptionLine", "")
    kids = False
    plat = ai.get("platforms", {})

    def join(*parts: str) -> str:
        return "\n\n".join(p for p in parts if p)

    def pick(n: int) -> str:  # n hashtag đầu, luôn giữ hashtag thương hiệu
        brand = [t for t in tags if cfg.brand.lower() in t.lower()]
        rest = [t for t in tags if t not in brand]
        return " ".join(rest[: max(0, n - len(brand))] + brand)

    yt_title = title if len(title) <= 100 else title[:99].rstrip() + "…"
    if "#shorts" not in yt_title.lower() and len(yt_title) + 8 <= 100:
        yt_title += " #Shorts"
    kw = [t.lstrip("#") for t in tags if t.lower() != "#shorts"]
    yt_tags, n = [], 0
    for k in kw:  # YouTube: thẻ tối đa 500 ký tự
        if n + len(k) + 1 > 500:
            break
        yt_tags.append(k)
        n += len(k) + 1
    platforms = [
        {"id": "youtube", "name": "YouTube", "fields": [
            {"label": "Tiêu đề", "text": yt_title, "limit": 100},
            {"label": "Mô tả", "text": join(desc, question, src_line, pick(5), ai_line), "limit": 5000},
            {"label": "Thẻ", "text": ", ".join(yt_tags), "limit": 500},
        ], "notes": [
            ("Dành cho trẻ em: chọn “Có, nội dung dành cho trẻ em”." if kids else "Dành cho trẻ em: chọn “Không” (trừ khi video làm riêng cho trẻ)."),
            "Nội dung thay đổi/tổng hợp: " + (plat.get("youtube", {}).get("note") or ("Bật." if plat.get("youtube", {}).get("label") else "Không bắt buộc.")),
            "3 hashtag đầu trong mô tả hiện phía trên tiêu đề.",
        ]},
        {"id": "tiktok", "name": "TikTok", "fields": [
            {"label": "Chú thích", "text": join(desc, question, pick(5)), "limit": 4000},
        ], "notes": [
            "Nhãn AI: " + (plat.get("tiktok", {}).get("note") or ""),
            "Chú thích ngắn: mô tả + câu hỏi + 5 hashtag (nguồn đã có trong video). Ảnh bìa: chọn khung đầu (ảnh hook) hoặc tải Ảnh bìa 9:16." + (" Video cho trẻ: TikTok yêu cầu người xem ≥ 13 tuổi — xem lưu ý trong báo cáo." if kids else ""),
        ]},
        {"id": "meta", "name": "Facebook · Instagram", "fields": [
            {"label": "Chú thích Facebook", "text": join(title, desc, question, src_line, pick(5)), "limit": 63206},
            {"label": "Chú thích Instagram", "text": join(desc, question, pick(5)), "limit": 2200},
        ], "notes": [
            "Nhãn AI: " + (plat.get("facebook_instagram", {}).get("note") or ""),
            "Instagram: tối đa 5 hashtag mỗi bài, chú thích ≤ 2.200 ký tự.",
        ]},
    ]
    return {"title": title, "hook": seo.get("hook", ""), "thumbTitle": seo.get("thumbTitle", ""), "hashtags": tags,
            "aiLine": ai_line, "aiNote": ai.get("note", ""), "kids": kids, "platforms": platforms,
            "source": "seo.json" if sj.exists() else "seo.txt"}


def _rename_retry(src: Path, dst: Path) -> None:
    """ĐỔI TÊN (cùng ổ đĩa, nguyên khối) — không chép rồi xóa, nên không bao giờ để lại bản dở.
    Windows khóa file đang được phát/đọc: thử lại ~3 giây (trình duyệt vừa đóng video cần chút thời gian nhả file)."""
    for i in range(16):
        try:
            os.replace(src, dst)
            return
        except PermissionError:
            if i == 15:
                raise
            time.sleep(0.2)


def _trash_slot(base: Path, *parts: str) -> Path:
    """base/_trash/<thời điểm>/<parts…> chưa tồn tại (bấm 2 lần trong cùng giây không đè)."""
    stamp = time.strftime("%Y%m%d-%H%M%S")
    t, k = base / "_trash" / stamp / Path(*parts), 1
    while t.exists():
        t, k = base / "_trash" / f"{stamp}-{k}" / Path(*parts), k + 1
    t.parent.mkdir(parents=True, exist_ok=True)
    return t


@app.delete("/api/projects/{name}")
def api_project_delete(name: str):
    """Xóa một dự án (mọi skill) — CHỈ khi dự án không còn video nào (xóa video trong Thư viện trước): CHUYỂN project/<tên>/ vào project/_trash/ và output/<tên>/ vào output/_trash/
    (khôi phục được bằng cách chuyển lại). Bộ nhiều tập: chỉ xóa được TẬP CUỐI (giữ số tập + danh sách từ đã dạy đúng)."""
    name = _check_name(name)
    pdir = project_dir(cfg, name)
    if not pdir.exists() or name in ("vendor",) or name.startswith("_"):
        raise HTTPException(404, "Không có dự án này")
    if any(j["name"] == name and j["status"] in ("queued", "running") for j in JOBS.values()):
        raise HTTPException(409, "Dự án đang chạy việc — đợi xong (hoặc dừng) rồi xóa.")
    vids = sorted((cfg.path("output") / name).glob("*/final*.mp4")) if (cfg.path("output") / name).exists() else []
    if vids:  # tránh xóa nhầm dự án mất toàn bộ video: phải xóa từng video trong Thư viện trước
        raise HTTPException(409, f"Dự án còn {len(vids)} video ({', '.join(v.parent.name + '/' + v.name for v in vids[:4])}"
                                 f"{'…' if len(vids) > 4 else ''}). Xóa hết video của dự án trong Thư viện trước rồi mới xóa được dự án.")
    busy = HTTPException(409, "Có file của dự án đang được mở (video đang phát, file đang xem) — đóng lại rồi thử lại.")
    moved: list[Path] = []
    pairs = [(pdir, _trash_slot(cfg.path("projects"), name))]
    od = cfg.path("output") / name
    if od.exists():
        pairs.append((od, _trash_slot(cfg.path("output"), name)))
    try:
        for src, dst in pairs:
            _rename_retry(src, dst)
            moved.append(dst)
    except PermissionError:
        for (src, dst) in pairs[: len(moved)]:  # hoàn tác
            os.replace(dst, src)
        raise busy from None
    return {"ok": True, "trash": [str(p.relative_to(ROOT)) for p in moved]}


@app.delete("/api/library")
def api_library_delete(f: str):
    """Xóa một video khỏi thư viện: CHUYỂN vào output/_trash/<thời điểm>/ (khôi phục được), không xóa vĩnh viễn.
    final.mp4 → chuyển cả thư mục nước đó; final_<style>.mp4 → chuyển video + thumbnail/cover/report cùng hậu tố."""
    root = cfg.path("output").resolve()
    v = (root / f).resolve()
    if root not in v.parents or v.suffix != ".mp4" or not v.name.startswith("final") or not v.exists():
        raise HTTPException(404, "Không có video này")
    if any(j["name"] == v.parent.parent.name and j["status"] in ("queued", "running") for j in JOBS.values()):
        raise HTTPException(409, "Dự án đang chạy việc — đợi xong rồi xóa.")
    stamp = time.strftime("%Y%m%d-%H%M%S")
    trash = root / "_trash" / stamp / v.parent.parent.name / v.parent.name
    k = 1
    while trash.exists():  # bấm xóa 2 lần trong cùng một giây
        trash = root / "_trash" / f"{stamp}-{k}" / v.parent.parent.name / v.parent.name
        k += 1
    trash.parent.mkdir(parents=True, exist_ok=True)

    busy = HTTPException(409, "Video đang được mở (phát/tải) nên Windows khóa file — đóng trình phát hoặc tab đang mở video rồi thử lại.")
    suffix = v.stem[5:]  # "" hoặc "_kawaii"
    if suffix == "":
        moved = [p.name for p in v.parent.iterdir()]
        try:
            _rename_retry(v.parent, trash)  # chuyển cả thư mục nước đó trong một lần
        except PermissionError:
            raise busy from None
    else:
        trash.mkdir(parents=True, exist_ok=True)
        moved: list[str] = []
        try:
            for name in (v.name, f"thumbnail{suffix}.jpg", f"cover{suffix}.jpg", f"report{suffix}.md", f"thumb_{v.stem}.jpg"):
                p = v.parent / name
                if p.exists():
                    _rename_retry(p, trash / name)
                    moved.append(name)
        except PermissionError:
            for name in moved:  # hoàn tác: trả các file đã chuyển về chỗ cũ
                os.replace(trash / name, v.parent / name)
            raise busy from None
    return {"ok": True, "trash": str(trash.relative_to(root.parent)), "moved": moved}


@app.get("/api/thumb")
def api_thumb(f: str):
    root = cfg.path("output").resolve()
    v = (root / f).resolve()
    if root not in v.parents or v.suffix != ".mp4" or not v.exists():
        raise HTTPException(404, "Không có video")
    th = v.with_name(f"thumb_{v.stem}.jpg")
    if not th.exists() or th.stat().st_mtime < v.stat().st_mtime:
        t = max(0.5, _duration(v) * 0.35)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", str(v), "-frames:v", "1", "-vf", "scale=360:-2",
                        "-q:v", "4", str(th)], check=False)
    if not th.exists():
        raise HTTPException(500, "Không tạo được ảnh bìa")
    return FileResponse(th, headers={"Cache-Control": "max-age=300"})


# ------------------------------------------------------------------ skill học từ vựng


# ------------------------------------------------------------------ skill giọng thật: quay thật / thu âm / tin tức
REAL_CLI = {"tin-tuc": "tintuc"}


def _real(name: str) -> tuple[Path, dict]:
    pdir = project_dir(cfg, _check_name(name))
    pj = pdir / "project.json"
    if not pj.exists():
        raise HTTPException(404, "Không có dự án")
    proj = json.loads(pj.read_text(encoding="utf-8"))
    if proj.get("type") not in REAL_CLI:
        raise HTTPException(400, "Dự án không thuộc skill giọng thật")
    return pdir, proj


def _jload(p: Path):
    try:
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None
    except Exception:  # noqa: BLE001
        return None


@app.get("/api/real/{name}")
def api_real(name: str):
    pdir, proj = _real(name)
    lang = proj.get("lang", "vi")
    od = output_dir(cfg, name, lang)
    outputs = sorted(str(p.relative_to(od)).replace("\\", "/") for p in od.rglob("*") if p.is_file() and not p.name.startswith("thumb_")) if od.exists() else []
    tr = _jload(pdir / "transcript.json")
    w = pdir / "build" / lang
    preview = None
    if (w / "props.json").exists() and (w / "public" / "mix.wav").exists():
        preview = {"props": f"/proj/{name}/build/{lang}/props.json", "public": f"/proj/{name}/build/{lang}/public/", "mtime": (w / "props.json").stat().st_mtime}
    files = {k: (pdir / k) for k in ("cuts.json", "edit.json", "script.json", "claims.md", "sources.json")}
    return {"name": name, "type": proj["type"], "project": proj, "lang": lang,
            "cuts": _jload(files["cuts.json"]), "edit": _jload(files["edit.json"]), "script": _jload(files["script.json"]),
            "claims": files["claims.md"].read_text(encoding="utf-8") if files["claims.md"].exists() else None,
            "sources": _jload(files["sources.json"]),
            "transcript": " ".join(s["text"] for s in tr["segments"]) if tr else "",
            "words": [w["w"] for s in tr["segments"] for w in s["words"] if w["w"].strip()] if tr else [],
            "mtimes": {k: v.stat().st_mtime for k, v in files.items() if v.exists()} | {"project": (pdir / "project.json").stat().st_mtime},
            "outputs": outputs, "outputMtime": max((v.stat().st_mtime for v in od.glob("final*.mp4")), default=0) if od.exists() else 0,
            "preview": preview, "claude": bool(shutil.which("claude")),
            "overridesMtime": (w / "overrides.json").stat().st_mtime if (w / "overrides.json").exists() else 0}


def _ov_dir(name: str) -> tuple[Path, Path]:
    pdir, proj = _real(name)
    work = pdir / "build" / proj.get("lang", "vi")
    return work / "overrides.json", work / "overrides_history"


@app.get("/api/real/{name}/overrides")
def api_real_overrides(name: str, version: str | None = None):
    """Lớp chỉnh tay (tab Tinh Chỉnh) + danh sách phiên bản đã lưu."""
    cur, hist = _ov_dir(name)
    vers = sorted((p.stem for p in hist.glob("*.json")), reverse=True) if hist.exists() else []
    if version:
        p = hist / f"{version}.json"
        if not p.exists():
            raise HTTPException(404, "Không có phiên bản này")
        return {"overrides": json.loads(p.read_text(encoding="utf-8")), "versions": vers}
    return {"overrides": json.loads(cur.read_text(encoding="utf-8")) if cur.exists() else {}, "versions": vers,
            "mtime": cur.stat().st_mtime if cur.exists() else 0}


@app.put("/api/real/{name}/overrides")
def api_real_overrides_save(name: str, body: dict = Body(...)):
    cur, hist = _ov_dir(name)
    cur.parent.mkdir(parents=True, exist_ok=True)
    hist.mkdir(parents=True, exist_ok=True)
    data = {k: body.get(k) or ({} if k != "added" else []) for k in ("items", "added", "notes")}
    cur.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    (hist / time.strftime("%Y%m%d-%H%M%S")).with_suffix(".json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    for old in sorted(hist.glob("*.json"))[:-40]:  # giữ 40 phiên bản gần nhất
        old.unlink()
    return {"ok": True, "mtime": cur.stat().st_mtime}


@app.put("/api/real/{name}/cuts")
def api_real_cuts(name: str, body: dict = Body(...)):
    """Giữ/cắt từng đoạn: body {"keep": {"c3": true, ...}}. Sửa danh sách sau khi đã duyệt → về chờ duyệt."""
    pdir, proj = _real(name)
    cuts = _jload(pdir / "cuts.json") or []
    keep = body.get("keep") or {}
    changed = False
    for c in cuts:
        if c["id"] in keep and bool(keep[c["id"]]) != bool(c.get("keep")):
            c["keep"] = bool(keep[c["id"]])
            changed = True
    (pdir / "cuts.json").write_text(json.dumps(cuts, ensure_ascii=False, indent=2), encoding="utf-8")
    if changed and proj.get("status") == "cuts_approved":
        proj["status"] = "cuts_pending"
        (pdir / "project.json").write_text(json.dumps(proj, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"ok": True, "status": proj.get("status")}


@app.put("/api/real/{name}/script")
def api_real_script(name: str, body: dict = Body(...)):
    pdir, _ = _real(name)
    p = pdir / "script.json"
    if p.exists():
        shutil.copy2(p, p.with_suffix(".json.bak"))
    p.write_text(json.dumps(body, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"ok": True}


@app.post("/api/real/{name}/approve")
def api_real_approve(name: str, body: dict = Body(default={})):
    pdir, proj = _real(name)
    ok = body.get("approved", True)
    proj["status"] = "script" + ("_approved" if ok else "_pending")
    (pdir / "project.json").write_text(json.dumps(proj, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"status": proj["status"]}


def real_job(body: dict) -> dict:
    kind, typ = body["kind"], body.get("type", "")
    name = _check_name(body.get("name", ""))
    if kind == "real_analyze" and body.get("uniqueName"):  # tên tự đặt (ô tên ẩn): trùng dự án cũ → thêm -2, -3…
        base, k = name, 2
        while project_dir(cfg, name).exists() or any(project_dir(cfg, f"{name}-{x}").exists() for x in ("vi", "en")):
            name, k = _check_name(f"{base[:46]}-{k}"), k + 1
    if kind != "real_analyze":
        typ = _real(name)[1]["type"]
    cli = REAL_CLI.get(typ)
    if not cli:
        raise HTTPException(400, "Loại dự án không hợp lệ")
    style = body.get("style") if body.get("style") in STYLES else None
    if kind == "real_ending":  # Claude viết lại câu kết theo câu/ngữ cảnh người dùng → 3 phương án để chọn rồi duyệt
        if typ != "tin-tuc":
            raise HTTPException(400, "Chỉ dùng cho dự án tin tức.")
        if not shutil.which("claude"):
            raise HTTPException(400, "Cần Claude Code (lệnh claude) để viết lại câu kết.")
        args = ["tintuc", "ending", name]
        for k in ("ending", "context"):
            v = (body.get(k) or "").strip()
            if v:
                args += [f"--{k}", v[:600]]
        if len(args) == 3:
            raise HTTPException(400, "Nhập câu kết mong muốn hoặc mô tả ngữ cảnh.")
        return start_job("real_ending", name, anhwoca(*args), {"type": typ, "country": _real(name)[1].get("lang", "vi")})
    if kind == "real_localize":  # thêm video ngôn ngữ khác CHUNG một tin (Claude viết lại từ nguồn + claims, không tìm web)
        lg = body.get("lang") if body.get("lang") in ("vi", "en") else "en"
        if not shutil.which("claude"):
            raise HTTPException(400, "Cần Claude Code (lệnh claude) để viết bản ngôn ngữ khác.")
        return start_job("real_localize", name, anhwoca("tintuc", "localize", name, "--lang", lg), {"type": typ, "country": lg, "pairs": [f"{name}-{lg}"]})
    if kind == "real_analyze":
        if typ == "tin-tuc":
            args = ["tintuc", "research", "--name", name, "--duration", str(int(body.get("duration", 60))), "--lang", body.get("lang", "vi"),
                    "--tone", body.get("tone", "trung-lap"), "--format", body.get("format") if body.get("format") in ("hoat-hinh", "ban-tin") else "hoat-hinh"]
            langs = [x for x in (body.get("langs") or [body.get("lang", "vi")]) if x in ("vi", "en")] or ["vi"]
            args[args.index("--lang") + 1] = langs[0]  # ngôn ngữ chính; các ngôn ngữ còn lại = video phụ CHUNG một tin
            for x in langs[1:]:
                args += ["--also", x]
            for u in body.get("links") or []:
                if u.strip():
                    args += ["--link", u.strip()]
            if (body.get("brief") or "").strip():
                args += ["--brief", body["brief"].strip()]
            art = (body.get("article") or "").strip()
            if art:  # nội dung bài báo dài → ghi file (tránh giới hạn dòng lệnh)
                up = ROOT / "input" / "uploads"
                up.mkdir(parents=True, exist_ok=True)
                af = up / f"bai-bao-{name}.txt"
                af.write_text(art, encoding="utf-8")
                args += ["--article-file", str(af)]
            for k in ("ending", "context"):
                v = (body.get(k) or "").strip()
                if v:
                    args += [f"--{k}", v[:600]]
            for im in body.get("refPhotos") or []:  # ảnh tin (tab Nguồn Tin) chỉ để Claude vẽ lại bằng code
                if not Path(str(im)).is_file():
                    raise HTTPException(400, f"Không thấy ảnh mẫu trên máy chủ: {Path(str(im)).name}")
                args += ["--ref-photo", str(im)]
            for im in body.get("images") or []:
                if not Path(str(im)).is_file():
                    raise HTTPException(400, f"Không thấy ảnh đính kèm trên máy chủ: {Path(str(im)).name}")
                args += ["--image", str(im)]
            for lg, v in (body.get("voices") or {}).items():  # giọng đọc chọn ở hộp tạo
                if lg in ("vi", "en") and str(v or "").strip():
                    args += ["--voice", f"{lg}={str(v).strip()[:40]}"]
            if (body.get("imageCredit") or "").strip():
                args += ["--image-credit", body["imageCredit"].strip()[:60]]
            if str(body.get("imageRights") or "") in __import__("pipeline.safety", fromlist=["RIGHTS"]).RIGHTS:
                args += ["--image-rights", str(body["imageRights"])]
            vid = (body.get("video") or "").strip()
            if vid:  # video tham khảo: file trên máy chủ (chọn bằng Duyệt… hoặc Tải lên…)
                if not Path(vid).is_file():
                    raise HTTPException(400, "Không thấy file video tham khảo trên máy chủ.")
                args += ["--video", vid]
            if not shutil.which("claude"):
                raise HTTPException(400, "Skill tin tức cần Claude Code (lệnh claude) để tìm và đối chiếu nguồn.")
        else:
            src = Path(body.get("file", ""))
            if not src.is_file():
                raise HTTPException(400, "Không thấy file " + ("video" if typ == "quay-that" else "ghi âm"))
            args = [cli, "analyze", str(src), "--name", name, "--lang", body.get("lang", "vi")]
            if typ == "thu-am":
                args += ["--visual", body.get("visual", "mix")]
        if style:
            args += ["--style", style]
        if body.get("force"):
            args.append("--force")
        extra = [f"{name}-{x}" for x in (args[i + 1] for i, v in enumerate(args) if v == "--also")]
        meta = {"country": body.get("lang", "vi"), "type": typ, "stage_kind": f"real_analyze:{typ}", "pairs": extra}
        if body.get("auto"):
            build = [cli, "build", name, "--auto"] + (["--style", style] if style else [])
            n = 1 + len(extra)
            meta["steps"] = [("Chuẩn bị" + (f" ({n} ngôn ngữ)" if extra else ""), anhwoca(*args), f"real_analyze:{typ}", 90 * (1 + 0.4 * len(extra)), 0.4)]
            meta["steps"] += [(f"Dựng video {k + 1}/{n}", anhwoca(*([cli, "build", nm, "--auto"] + (["--style", style] if style else []))), f"real_build:{typ}", 150, 0.6 / n)
                              for k, nm in enumerate([name] + extra)]
            return start_job("real_auto", name, None, meta)
        return start_job("real_analyze", name, anhwoca(*args), meta)
    args = [cli, "build", name]
    if body.get("format") in ("hoat-hinh", "ban-tin"):  # đổi phong cách tin khi dựng
        args += ["--format", body["format"]]
    if style:
        args += ["--style", style]
    if body.get("auto"):
        args.append("--auto")
    if body.get("sfx"):
        args.append("--sfx")
    if kind == "real_preview":
        args.append("--props-only")
    return start_job(kind, name, anhwoca(*args), {"type": typ, "style": style, "stage_kind": f"{kind}:{typ}"})


# ------------------------------------------------------------------ Claude
STAGE_TASK = {
    "free": "Làm việc trên dự án tin tức project/{name} (đọc CLAUDE.md; chỉ sửa script.json/claims.md của dự án).",
}


def claude_cmd(name: str, stage: str, country: str, prompt: str) -> list[str]:
    task = STAGE_TASK.get(stage, STAGE_TASK["free"]).format(name=name, country=country)
    full = (
        f"Bạn đang làm cho WocaNews (đọc CLAUDE.md trước). {task}\n"
        f"Yêu cầu của người dùng: {prompt.strip() or '(không có thêm)'}\n"
        f"Chỉ được sửa file project/{name}/script.json. Không chạy lệnh cài đặt, không dùng mạng. "
        f"Chữ '{cfg.brand}' không được xuất hiện trong thoại/hook. Trả lời ngắn bằng tiếng Việt: đã đổi gì."
    )
    pf = project_dir(cfg, name) / "prompts.jsonl"
    with pf.open("a", encoding="utf-8") as f:
        f.write(json.dumps({"t": time.time(), "stage": stage, "country": country, "prompt": prompt}, ensure_ascii=False) + "\n")
    exe = shutil.which("claude")
    if not exe:
        raise HTTPException(400, "Không thấy Claude Code CLI ('claude'). Prompt đã lưu vào prompts.jsonl để làm tay.")
    return [exe, "-p", full, "--permission-mode", "acceptEdits", "--allowedTools", "Read", "Edit", "Write", "Glob", "Grep"]


# ------------------------------------------------------------------ files
app.mount("/fonts", StaticFiles(directory=str(cfg.path("fonts_dir"))), name="fonts")
app.mount("/am-thanh", StaticFiles(directory=str(cfg.path("sfx_dir").parent)), name="amthanh")  # Thư Viện Âm Thanh (CC0) — nghe thử
app.mount("/proj", StaticFiles(directory=str(cfg.path("projects"))), name="proj")
cfg.path("output").mkdir(exist_ok=True)
app.mount("/out", StaticFiles(directory=str(cfg.path("output"))), name="out")


HTTPS_PORT: int | None = None  # cổng HTTPS (LAN) khi chạy `anhwoca ui --lan --https`

PHONE_PAGE = """<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cài WocaNews lên điện thoại</title><link rel="icon" href="/favicon.ico">
<style>body{{margin:0;background:#0d1018;color:#eef0f6;font:15px/1.6 system-ui,sans-serif}}main{{max-width:560px;margin:auto;padding:22px 18px 40px}}
h1{{font-size:22px;margin:6px 0 14px}}h2{{font-size:16px;margin:22px 0 6px;color:#ffb35c}}ol{{padding-left:20px}}li{{margin:6px 0}}
a.b{{display:block;text-align:center;background:#ff5a36;color:#fff;text-decoration:none;font-weight:700;padding:12px;border-radius:12px;margin:10px 0}}
.n{{background:#151a26;border-radius:12px;padding:12px 14px;color:#aab1c4;font-size:13.5px}}code{{background:#151a26;padding:2px 6px;border-radius:6px}}</style>
<main><img src="/logo.png" width="56" height="56" style="border-radius:14px"><h1>Cài WocaNews lên điện thoại</h1>
<div class="n">Điện thoại và máy tính phải chung mạng Wi-Fi. Máy tính phải đang mở <b>chay-web.bat</b>.</div>
{https}
<h2>iPhone (Safari) — không cần chứng chỉ</h2><ol><li>Mở <code>{http_url}</code> bằng Safari, nhập mã truy cập.</li>
<li>Bấm nút Chia sẻ → <b>Thêm vào Màn hình chính</b>.</li></ol>
<h2>Android — cách nhanh (lối tắt)</h2><ol><li>Mở <code>{http_url}</code> bằng Chrome, nhập mã truy cập.</li><li>Menu ⋮ → <b>Thêm vào màn hình chính</b>.</li></ol>
<div class="n">Lối tắt qua http vẫn mở trong khung trình duyệt. Muốn chạy như ứng dụng thật (toàn màn hình, có trong danh sách ứng dụng) thì dùng cách HTTPS ở trên.</div></main></html>"""


@app.get("/ca.crt")
def ca_cert():
    """Chứng chỉ CA nội bộ (chỉ ký cho IP mạng riêng) — tải về điện thoại để dùng HTTPS trong LAN."""
    from .https import ca_der

    return FileResponse(ca_der(cfg), media_type="application/x-x509-ca-cert", filename="woca-studio-ca.crt")


@app.get("/dien-thoai")
def phone_page(request: Request):
    host = (request.url.hostname or "127.0.0.1")
    ip = host if host not in ("127.0.0.1", "localhost") else (lan_ips() or [host])[0]
    http_url = f"http://{ip}:{request.url.port or 5678}"
    if HTTPS_PORT:
        https = (f"""<h2>Android — cài như ứng dụng (khuyên dùng)</h2><ol>
<li>Tải chứng chỉ nội bộ: <a class="b" href="/ca.crt">Tải chứng chỉ WocaNews</a></li>
<li>Cài đặt → Bảo mật → Mã hóa và thông tin xác thực → <b>Cài đặt chứng chỉ</b> → <b>Chứng chỉ CA</b> → chọn file vừa tải.
(Tên mục hơi khác tùy hãng máy; tìm "chứng chỉ CA" trong Cài đặt.)</li>
<li>Mở <a href="https://{ip}:{HTTPS_PORT}/">https://{ip}:{HTTPS_PORT}</a> bằng Chrome, nhập mã truy cập.</li>
<li>Menu ⋮ → <b>Cài đặt ứng dụng</b> (Install app).</li></ol>
<div class="n">Chứng chỉ này do chính máy tính của bạn tạo, chỉ có hiệu lực cho địa chỉ mạng nội bộ (192.168.x.x, 10.x.x.x, 172.16–31.x.x) —
không dùng được cho bất kỳ trang web nào trên Internet. Gỡ bất cứ lúc nào trong Cài đặt → Thông tin xác thực người dùng.</div>""")
    else:
        https = '<div class="n">Muốn cài như ứng dụng thật trên Android: chạy <code>chay-web.bat</code> bản mới (có HTTPS) rồi mở lại trang này.</div>'
    return HTMLResponse(PHONE_PAGE.format(https=https, http_url=http_url))


@app.get("/{path:path}")
def spa(path: str):
    f = WEB_DIST / path
    if path and f.is_file() and WEB_DIST in f.resolve().parents:
        return FileResponse(f)
    idx = WEB_DIST / "index.html"
    if not idx.exists():
        return JSONResponse({"error": "Chưa build giao diện: cd studio && npx vite build"}, status_code=503)
    return FileResponse(idx, headers={"Cache-Control": "no-cache, no-store, must-revalidate"})  # luôn lấy giao diện mới nhất


def lan_ips() -> list[str]:
    """Địa chỉ IPv4 trong mạng nội bộ của máy này (không gửi gói tin nào ra ngoài)."""
    import socket

    ips: list[str] = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))  # UDP connect: chỉ chọn card mạng, không gửi dữ liệu
        ips.append(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if ip not in ips:
                ips.append(ip)
    except OSError:
        pass
    return [ip for ip in ips if not ip.startswith(("127.", "169.254."))]


def serve(port: int = 5678, open_browser: bool = True, lan: bool = False, https_port: int | None = None, online: bool = False) -> None:
    import uvicorn

    global ONLINE_ON
    ONLINE_ON = online
    if online:
        print("")
        print("  ── Truy cập TỪ INTERNET (qua đường hầm Cloudflare) ──")
        print(f"     Mã truy cập online: {online_key()}   (đổi mã: xóa project\\_online_key.txt rồi chạy lại)")
        print("     Nhập sai 5 lần → khóa địa chỉ đó 30 phút. Không gửi mã này cho ai.")
        print("")
    if not (WEB_DIST / "index.html").exists():
        print("• Build giao diện web lần đầu...")
        subprocess.run(["npx.cmd", "vite", "build"], cwd=ROOT / "studio", check=True)
    url = f"http://127.0.0.1:{port}"
    print(f"✓ AnhWocaNews: {url}  (Ctrl+C để dừng)")
    if lan:
        key = lan_key()
        print("")
        print("  ── Truy cập từ máy khác trong mạng nội bộ (LAN) ──")
        for ip in lan_ips() or ["<địa chỉ IP máy này>"]:
            print(f"     http://{ip}:{port}/?key={key}")
        print(f"     Mã truy cập: {key}   (đổi mã: xóa file project\\_lan_key.txt rồi chạy lại)")
        print("     Lần đầu Windows có thể hỏi cho Python qua tường lửa → chọn mạng Riêng tư (Private) → Cho phép.")
        ips = lan_ips()
        print(f"     Cài lên điện thoại: mở http://{(ips or ['<IP>'])[0]}:{port}/dien-thoai trên điện thoại")
        print("")
    if open_browser:
        import webbrowser

        threading.Timer(1.5, lambda: webbrowser.open(url)).start()
    if not (lan and https_port):
        uvicorn.run(app, host="0.0.0.0" if lan else "127.0.0.1", port=port, log_level="warning")
        return
    # LAN + HTTPS: chạy song song http (máy này + điện thoại cũ) và https (cài ứng dụng PWA trên Android)
    import asyncio

    global HTTPS_PORT
    from .https import ensure

    try:
        cert, key = ensure(cfg, lan_ips())
    except Exception as e:  # noqa: BLE001
        print(f"! Không tạo được chứng chỉ HTTPS ({e}) — chỉ chạy http.")
        uvicorn.run(app, host="0.0.0.0", port=port, log_level="warning")
        return
    HTTPS_PORT = https_port
    for ip in lan_ips():
        print(f"     HTTPS (cài ứng dụng): https://{ip}:{https_port}")
    servers = [uvicorn.Server(uvicorn.Config(app, host="0.0.0.0", port=port, log_level="warning")),
               uvicorn.Server(uvicorn.Config(app, host="0.0.0.0", port=https_port, log_level="warning",
                                             ssl_certfile=str(cert), ssl_keyfile=str(key)))]

    async def _both():
        await asyncio.gather(*(s.serve() for s in servers))

    asyncio.run(_both())
