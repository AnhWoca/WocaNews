"""Gemini (tùy chọn) — dùng GEMINI CLI chính thức của Google với tài khoản Google của người dùng (gói Google AI Pro),
để làm bớt các bước đang tốn lượt Claude. KHÔNG dùng API trả phí, KHÔNG đọc token/khóa (chỉ kiểm tra có file đăng nhập).

- Cài: `npm install -g @google/gemini-cli` rồi chạy `gemini` một lần, chọn "Login with Google" (người dùng tự đăng nhập
  trên trình duyệt). Giao diện có nút mở cửa sổ đăng nhập.
- Lựa chọn: `project/_ai_pref.json` {"gemini": bool, "steps": [...], "fallback": bool} (giao diện: ô "Ưu tiên Gemini"),
  mặc định lấy từ config `ai`. Tắt (mặc định) → mọi thứ như cũ, chỉ Claude.
- Bước dùng được (`STEPS`): translate (dịch tiêu đề Nguồn tin), localize (viết bản ngôn ngữ thứ 2), ending (viết lại câu kết),
  hoatcanh (vẽ hoạt cảnh từ mô tả), research (tìm nguồn + kiểm chứng + viết kịch bản — bước tốn nhất).
- Gemini lỗi / hết lượt → tự quay về Claude (fallback, mặc định bật) và ghi rõ trong nhật ký việc.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import time
from pathlib import Path

from .config import ROOT

STEPS = {
    "translate": "Dịch tiêu đề/tóm tắt tab Nguồn tin",
    "localize": "Viết bản ngôn ngữ thứ hai",
    "ending": "Viết lại câu kết",
    "hoatcanh": "Vẽ hoạt cảnh từ mô tả",
    "research": "Tìm nguồn, kiểm chứng, viết kịch bản",
}
PREF = ROOT / "project" / "_ai_pref.json"
LOG = ROOT / "project" / "_gemini_usage.jsonl"
_help_cache: dict = {}


def exe() -> str | None:
    return shutil.which("gemini")


def _cfg_ai() -> dict:
    try:
        from .config import load_config

        return load_config().raw.get("ai") or {}
    except Exception:  # noqa: BLE001
        return {}


def pref() -> dict:
    ai = _cfg_ai()
    d = {"gemini": bool(ai.get("prefer_gemini", False)), "steps": list(ai.get("gemini_steps") or ["translate", "localize", "ending", "hoatcanh"]),
         "fallback": bool(ai.get("fallback_claude", True))}
    try:
        if PREF.exists():
            d.update({k: v for k, v in json.loads(PREF.read_text(encoding="utf-8")).items() if k in ("gemini", "steps", "fallback")})
    except (OSError, ValueError):
        pass
    d["steps"] = [s for s in d["steps"] if s in STEPS]
    return d


def save_pref(p: dict) -> dict:
    cur = pref()
    cur.update({k: v for k, v in (p or {}).items() if k in ("gemini", "steps", "fallback")})
    cur["steps"] = [s for s in cur["steps"] if s in STEPS]
    PREF.parent.mkdir(parents=True, exist_ok=True)
    PREF.write_text(json.dumps(cur, ensure_ascii=False, indent=2), encoding="utf-8")
    return cur


def status() -> dict:
    """Đã cài? Đã đăng nhập? (chỉ xem có file đăng nhập của Gemini CLI hay biến môi trường — không đọc nội dung)."""
    e = exe()
    home = Path(os.path.expanduser("~")) / ".gemini"
    logged = (home / "oauth_creds.json").exists() or bool(os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY"))
    ver = ""
    if e:
        try:
            ver = subprocess.run([e, "--version"], capture_output=True, text=True, timeout=30, encoding="utf-8", errors="replace").stdout.strip()[:40]
        except Exception:  # noqa: BLE001
            ver = ""
    return {"installed": bool(e), "loggedIn": bool(e) and logged, "version": ver, "pref": pref(), "steps": STEPS,
            "model": _cfg_ai().get("gemini_model", "gemini-2.5-pro"), "fastModel": _cfg_ai().get("gemini_fast_model", "gemini-2.5-flash")}


def use_for(kind: str) -> bool:
    p = pref()
    return bool(p["gemini"] and kind in p["steps"] and exe())


def _supports(flag: str) -> bool:
    e = exe()
    if not e:
        return False
    if "help" not in _help_cache:
        try:
            _help_cache["help"] = subprocess.run([e, "--help"], capture_output=True, text=True, timeout=60, encoding="utf-8", errors="replace").stdout
        except Exception:  # noqa: BLE001
            _help_cache["help"] = ""
    return flag in _help_cache["help"]


def _log(step: str, model: str, secs: float, code: int, chars_in: int, chars_out: int) -> None:
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        with open(LOG, "a", encoding="utf-8") as fh:
            fh.write(json.dumps({"at": time.time(), "project": os.environ.get("WOCA_PROJECT", ""), "step": step, "model": model,
                                 "secs": round(secs, 1), "code": code, "in": chars_in, "out": chars_out}, ensure_ascii=False) + "\n")
    except OSError:
        pass


def run(prompt: str, *, step: str, model: str | None = None, timeout: int = 900, cwd: Path | None = None, edit: bool = True,
        allowed: list[str] | None = None) -> tuple[int, str]:
    """Chạy Gemini CLI không tương tác. Lời nhắc đi qua stdin (tránh giới hạn độ dài dòng lệnh Windows).
    edit=True: cho phép công cụ ghi file (tự duyệt sửa file, KHÔNG tự duyệt lệnh shell)."""
    e = exe()
    if not e:
        return 127, "Chưa cài Gemini CLI (npm install -g @google/gemini-cli)."
    model = model or _cfg_ai().get("gemini_model", "gemini-2.5-pro")
    cmd = [e, "-m", model, "-p", "Làm đúng theo hướng dẫn ở trên (đã gửi qua stdin)."]
    if edit:
        cmd += ["--approval-mode", "auto_edit"] if _supports("--approval-mode") else []
    if allowed and _supports("--allowed-tools"):  # công cụ chạy không cần hỏi (vd tìm web, đọc trang) — KHÔNG gồm lệnh shell
        cmd += ["--allowed-tools", ",".join(allowed)]
    t0 = time.time()
    try:
        p = subprocess.run(cmd, input=prompt, cwd=str(cwd or ROOT), capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout,
                           env={**os.environ, "NO_COLOR": "1"})
    except subprocess.TimeoutExpired:
        _log(step, model, time.time() - t0, 124, len(prompt), 0)
        return 124, "Gemini quá thời gian."
    out = (p.stdout or "").strip()
    _log(step, model, time.time() - t0, p.returncode, len(prompt), len(out))
    err = (p.stderr or "")[-600:]
    if p.returncode != 0 and re.search(r"quota|rate limit|429|RESOURCE_EXHAUSTED", err + out, re.I):
        return 75, "HẾT LƯỢT GEMINI — " + err[-200:]
    return p.returncode, out if p.returncode == 0 else (out[-300:] + "\n" + err)


def _extract_json(text: str):
    m = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.S)
    raw = m.group(1) if m else text[text.find("{"): text.rfind("}") + 1]
    return json.loads(raw)


def gemini_json(prompt: str, path: Path, step: str, timeout: int = 900) -> dict:
    """Như overlay.claude_json nhưng bằng Gemini: file JSON do Gemini ghi (công cụ write_file) hoặc lấy JSON ở câu trả lời."""
    print(f"• Gemini: {step}...", flush=True)
    path.unlink(missing_ok=True)
    extra = (f"\n\nQUAN TRỌNG: ghi kết quả JSON (UTF-8) vào đúng file {path.as_posix()} bằng công cụ ghi file. "
             "Nếu không ghi được file thì in RA TOÀN BỘ JSON trong một khối ```json``` duy nhất. Không chạy lệnh shell.")
    web = kind_of(step) == "research"
    code, text = run(prompt + extra, step=step, timeout=timeout,
                     allowed=["read_file", "write_file", "replace", "glob", "read_many_files", *(["google_web_search", "web_fetch"] if web else [])])
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            pass
    if code == 0:
        try:
            data = _extract_json(text)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
            return data
        except (ValueError, json.JSONDecodeError):
            pass
    raise RuntimeError(f"Gemini không tạo được {path.name} ({code}): {text[-300:]}")


def kind_of(step: str) -> str:
    s = step.lower()
    if "tìm nguồn" in s:
        return "research"
    if s.startswith("viết bản"):
        return "localize"
    if "câu kết" in s:
        return "ending"
    if "hoạt cảnh" in s:
        return "hoatcanh"
    return "other"


def login_window() -> dict:
    """Mở cửa sổ dòng lệnh riêng chạy `gemini` để người dùng tự đăng nhập Google (chọn Login with Google)."""
    e = exe()
    if not e:
        return {"ok": False, "error": "Chưa cài Gemini CLI — chạy: npm install -g @google/gemini-cli"}
    flags = getattr(subprocess, "CREATE_NEW_CONSOLE", 0)
    subprocess.Popen([e], creationflags=flags, cwd=str(ROOT))
    return {"ok": True}
