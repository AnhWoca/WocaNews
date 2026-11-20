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
    before = load_usage(cfg) or {}
    t0 = time.time()
    p = subprocess.run(cmd, cwd=cwd or ROOT, stdin=subprocess.DEVNULL, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout,
                       env={**os.environ})
    result, limited, final, events = "", False, {}, []
    for line in (p.stdout or "").splitlines():
        try:
            ev = json.loads(line)
        except Exception:  # noqa: BLE001
            continue
        if ev.get("type") == "rate_limit_event":
            info = ev.get("rate_limit_info") or {}
            events.append(info)
            save_usage(cfg, info)
            limited = limited or info.get("status") == "rejected"
        elif ev.get("type") == "result":
            final = ev
            result = str(ev.get("result") or "")
            if ev.get("is_error") and any(k in result.lower() for k in ("limit", "usage", "quota")):
                limited = True
    try:
        _ledger(cfg, before, load_usage(cfg) or {}, final, time.time() - t0, events)
    except Exception:  # noqa: BLE001  (sổ mức dùng không được làm hỏng việc chính)
        pass
    if limited:
        return 75, f"{LIMIT_MSG} — tài khoản hiện tại đã dùng hết lượt. Mở “Tài khoản Claude” trên giao diện để đăng nhập tài khoản khác rồi bấm “Chạy lại”."
    return p.returncode, result or (p.stderr or "")[-600:]


def _ledger(cfg, before: dict, after: dict, final: dict, secs: float, events: list | None = None) -> None:
    """Sổ mức dùng theo DỰ ÁN (biến môi trường WOCA_PROJECT do dòng lệnh đặt): mỗi lần gọi Claude một dòng
    project/<tên>/claude_usage.jsonl — bước, token, chi phí quy đổi, % khung 5 giờ trước/sau (làm tròn 1% từ Claude Code)."""
    name = os.environ.get("WOCA_PROJECT", "")
    if not name:
        return
    pdir = cfg.path("projects") / name
    if not pdir.is_dir():
        return
    b5, a5 = before.get("fiveHour") or {}, after.get("fiveHour") or {}
    ev5 = [((e.get("fiveHour") or {}) if "fiveHour" in e else (e if e.get("rateLimitType") in (None, "five_hour") else {})) for e in (events or [])]
    ev5 = [e for e in ev5 if isinstance(e.get("utilization"), (int, float))]
    fresh = len(ev5) >= 2  # nhiều lượt trong lần chạy → mốc "trước" = lượt đầu (không lẫn mức dùng việc khác giữa hai lần chạy)
    if fresh:
        b5, a5 = ev5[0], ev5[-1]
    u = final.get("usage") or {}
    same = b5.get("resetsAt") and b5.get("resetsAt") == a5.get("resetsAt")
    d5 = (a5.get("utilization", 0) - b5.get("utilization", 0)) if same else a5.get("utilization")  # khung đã đặt lại → tính từ 0
    b7, a7 = before.get("sevenDay") or {}, after.get("sevenDay") or {}
    same7 = b7.get("resetsAt") and b7.get("resetsAt") == a7.get("resetsAt")
    d7 = (a7.get("utilization", 0) - b7.get("utilization", 0)) if same7 else a7.get("utilization")
    rec = {"ts": time.time(), "step": os.environ.get("WOCA_STEP", ""), "secs": round(secs, 1), "turns": final.get("num_turns"),
           "in": u.get("input_tokens", 0), "out": u.get("output_tokens", 0), "cacheRead": u.get("cache_read_input_tokens", 0),
           "cacheWrite": u.get("cache_creation_input_tokens", 0), "costUsd": final.get("total_cost_usd"),
           "util5hBefore": b5.get("utilization"), "util5hAfter": a5.get("utilization"), "events": len(events or []), "fresh": fresh,
           "d5h": round(max(0.0, d5), 4) if isinstance(d5, (int, float)) else None,
           "d7d": round(max(0.0, d7), 4) if isinstance(d7, (int, float)) else None}
    with open(pdir / "claude_usage.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


def video_usage(cfg, name: str) -> dict | None:
    """Tổng mức dùng Claude của MỘT tin (dự án chính + các bản ngôn ngữ cùng tin) và ước tính số video / 100% khung 5 giờ."""
    pdir = cfg.path("projects") / name
    try:
        proj = json.loads((pdir / "project.json").read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return None
    main = (proj.get("pair") or {}).get("main") or name
    names = list(dict.fromkeys([main, *(((proj.get("pair") or {}).get("langs") or {}).values()), name]))
    recs = []
    for n in names:
        f = cfg.path("projects") / n / "claude_usage.jsonl"
        if f.exists():
            for line in f.read_text(encoding="utf-8").splitlines():
                try:
                    recs.append(json.loads(line))
                except ValueError:
                    pass
    if not recs:
        return None
    videos = max(1, len({n for n in names if (cfg.path("output") / n).exists()}) or 1)
    tok = sum(r.get("in", 0) + r.get("out", 0) + r.get("cacheRead", 0) + r.get("cacheWrite", 0) for r in recs)
    d5 = sum(r.get("d5h") or 0 for r in recs)
    d7 = sum(r.get("d7d") or 0 for r in recs)
    cost = sum(r.get("costUsd") or 0 for r in recs)
    steps: dict[str, float] = {}
    for r in recs:
        steps[r.get("step") or "khác"] = steps.get(r.get("step") or "khác", 0) + (r.get("d5h") or 0)
    per = d5 / videos if videos else d5
    return {"calls": len(recs), "videos": videos, "tokens": tok, "costUsd": round(cost, 3), "pct5h": round(d5 * 100, 1), "pct7d": round(d7 * 100, 1),
            "pct5hPerVideo": round(per * 100, 1), "videosPer5h": (int(1 / per) if per > 0 else None),
            "bySteps": {k: round(v * 100, 1) for k, v in steps.items()},
            "note": "Ước tính: % khung 5 giờ do Claude Code báo (làm tròn 1%), cộng theo từng lần gọi; nếu cùng lúc bạn dùng Claude việc khác thì số này cao hơn thực tế."}


def run(prompt: str, tools: tuple[str, ...] = ("Read", "Write", "Edit"), timeout: int = 900, extra: list[str] | None = None, cwd=None):
    """Thay cho subprocess.run([claude -p …]) ở các bước soạn nội dung: trả đối tượng có returncode/stdout/stderr,
    ghi lại mức dùng; HẾT LƯỢT → dừng với thông báo rõ ràng (để giao diện mời đổi tài khoản + chạy lại)."""
    from types import SimpleNamespace

    from .config import load_config

    code, text = run_claude(load_config(), prompt, tools, timeout, extra=extra, cwd=cwd)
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
