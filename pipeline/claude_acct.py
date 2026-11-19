"""Tài khoản Claude Code đang dùng + mức dùng còn lại (chỉ qua lệnh CHÍNH THỨC của Claude Code, không đọc khóa/token).

- Tài khoản: `claude auth status --json` (email, gói, tổ chức, hạn đăng nhập).
- Mức dùng: mỗi lần studio gọi `claude -p` với `--output-format stream-json`, Claude Code trả sự kiện `rate_limit_event`
  (% đã dùng khung 5 giờ và 7 ngày, giờ đặt lại) → lưu vào project/_claude_usage.json. Nút "Làm mới" gửi một yêu cầu rất nhỏ.
- Đổi tài khoản: `claude auth logout` / `claude auth login` (đăng nhập trên trình duyệt do chính người dùng làm).
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import time
from pathlib import Path

from .config import ROOT

LIMIT_MSG = "HẾT LƯỢT CLAUDE"


def _exe() -> str | None:
    return shutil.which("claude")


def _usage_file(cfg) -> Path:
    return cfg.path("projects") / "_claude_usage.json"


def status() -> dict:
    exe = _exe()
    if not exe:
        return {"installed": False, "loggedIn": False}
    r = subprocess.run([exe, "auth", "status", "--json"], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60)
    try:
        d = json.loads(r.stdout)
    except Exception:  # noqa: BLE001
        return {"installed": True, "loggedIn": False, "error": (r.stderr or r.stdout)[-300:]}
    return {"installed": True, "loggedIn": bool(d.get("loggedIn")), "email": d.get("email"), "plan": d.get("subscriptionType") or d.get("planTier"),
            "org": d.get("orgName"), "authMethod": d.get("authMethod"), "expires": d.get("loginExpiresAt")}


def load_usage(cfg) -> dict | None:
    p = _usage_file(cfg)
    try:
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None
    except Exception:  # noqa: BLE001
        return None


def save_usage(cfg, info: dict, email: str | None = None) -> dict:
    w = info.get("unifiedWindows") or {}
    u = {"status": info.get("status"), "type": info.get("rateLimitType"), "resetsAt": info.get("resetsAt"),
         "fiveHour": w.get("five_hour"), "sevenDay": w.get("seven_day"), "checkedAt": time.time(), "email": email}
    _usage_file(cfg).write_text(json.dumps(u, ensure_ascii=False, indent=2), encoding="utf-8")
    return u


def run_claude(cfg, prompt: str, tools: tuple[str, ...], timeout: int = 900, extra: list[str] | None = None,
               cwd=None) -> tuple[int, str]:
    """Chạy `claude -p` dạng stream-json: ghi lại mức dùng, trả (mã thoát, câu trả lời cuối). Hết lượt → mã 75 + LIMIT_MSG."""
    exe = _exe()
    if not exe:
        return 127, "Không thấy Claude Code (lệnh claude)."
    cmd = [exe, "-p", prompt, "--permission-mode", "acceptEdits", *(["--allowedTools", *tools] if tools else []),
           "--output-format", "stream-json", "--verbose", *(extra or [])]
    p = subprocess.run(cmd, cwd=cwd or ROOT, stdin=subprocess.DEVNULL, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout,
                       env={**os.environ})
    result, limited = "", False
    for line in (p.stdout or "").splitlines():
        try:
            ev = json.loads(line)
        except Exception:  # noqa: BLE001
            continue
        if ev.get("type") == "rate_limit_event":
            info = ev.get("rate_limit_info") or {}
            save_usage(cfg, info)
            limited = limited or info.get("status") == "rejected"
        elif ev.get("type") == "result":
            result = str(ev.get("result") or "")
            if ev.get("is_error") and any(k in result.lower() for k in ("limit", "usage", "quota")):
                limited = True
    if limited:
        return 75, f"{LIMIT_MSG} — tài khoản hiện tại đã dùng hết lượt. Mở “Tài khoản Claude” trên giao diện để đăng nhập tài khoản khác rồi bấm “Chạy lại”."
    return p.returncode, result or (p.stderr or "")[-600:]


def run(prompt: str, tools: tuple[str, ...] = ("Read", "Write", "Edit"), timeout: int = 900):
    """Thay cho subprocess.run([claude -p …]) ở các bước soạn nội dung: trả đối tượng có returncode/stdout/stderr,
    ghi lại mức dùng; HẾT LƯỢT → dừng với thông báo rõ ràng (để giao diện mời đổi tài khoản + chạy lại)."""
    from types import SimpleNamespace

    from .config import load_config

    code, text = run_claude(load_config(), prompt, tools, timeout)
    if code == 75:
        raise SystemExit(text)
    return SimpleNamespace(returncode=code, stdout=text, stderr="")


def probe(cfg) -> dict | None:
    """Gửi một yêu cầu rất nhỏ để lấy mức dùng mới nhất."""
    code, _ = run_claude(cfg, "Trả lời đúng một chữ: ok", (), timeout=120, extra=["--max-turns", "1"])
    u = load_usage(cfg)
    if u is not None:
        st = status()
        u["email"] = st.get("email")
        _usage_file(cfg).write_text(json.dumps(u, ensure_ascii=False, indent=2), encoding="utf-8")
    return u


def logout() -> dict:
    exe = _exe()
    if not exe:
        return {"ok": False, "error": "Không thấy lệnh claude"}
    r = subprocess.run([exe, "auth", "logout"], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60)
    return {"ok": r.returncode == 0, "message": (r.stdout or r.stderr).strip()[-300:]}


def login_window() -> dict:
    """Mở MỘT CỬA SỔ dòng lệnh riêng chạy `claude auth login` — người dùng tự đăng nhập trên trình duyệt."""
    exe = _exe()
    if not exe:
        return {"ok": False, "error": "Không thấy lệnh claude"}
    flags = getattr(subprocess, "CREATE_NEW_CONSOLE", 0)
    subprocess.Popen([exe, "auth", "login"], creationflags=flags, cwd=str(ROOT))
    return {"ok": True}
