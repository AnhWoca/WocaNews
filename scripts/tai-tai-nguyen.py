"""Tải/chép tài nguyên lớn không có trong repo: mô hình AI, nhạc nền CC0, hiệu ứng âm thanh CC0.

Chạy: .venv\\Scripts\\python scripts\\tai-tai-nguyen.py   (cai-dat.bat tự gọi)
Bỏ qua những gì đã có. Không chạy script cài đặt nào của bên thứ ba.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS = ROOT / "models"
ASSETS = ROOT / "assets"
REFERENCE = Path(r"C:\Users\anhwo\Downloads\EDIT VIDEO CLAUDE")  # bộ tham khảo (chỉ đọc) nếu máy có
REPO = "AlCyron/anhwoca-video-studio"
ASSET_ZIP = "woca-assets-v1.zip"  # nhạc FreePD (Comedy, Upbeat, Miscellaneous) + SFX Kenney — đều CC0

HF_MODELS = [
    "Systran/faster-whisper-small",                       # MIT — căn mốc phụ đề
    "mobiuslabsgmbh/faster-whisper-large-v3-turbo",       # MIT — chép lời video gốc
    "pnnbao-ump/VieNeu-TTS-v3-Turbo",                     # giọng Việt
    "OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano",            # bộ giải mã âm thanh của VieNeu
    "OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano-ONNX",
]
FILES = {
    MODELS / "kokoro" / "kokoro-v1.0.onnx": "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx",
    MODELS / "kokoro" / "voices-v1.0.bin": "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin",
    MODELS / "piper" / "ar_JO-kareem-medium.onnx": "https://huggingface.co/rhasspy/piper-voices/resolve/main/ar/ar_JO/kareem/medium/ar_JO-kareem-medium.onnx",
    MODELS / "piper" / "ar_JO-kareem-medium.onnx.json": "https://huggingface.co/rhasspy/piper-voices/resolve/main/ar/ar_JO/kareem/medium/ar_JO-kareem-medium.onnx.json",
    MODELS / "piper" / "MODEL_CARD": "https://huggingface.co/rhasspy/piper-voices/resolve/main/ar/ar_JO/kareem/medium/MODEL_CARD",
}


def say(msg: str) -> None:
    print(msg, flush=True)


def download(url: str, dst: Path) -> None:
    if dst.exists() and dst.stat().st_size > 0:
        say(f"  [có rồi] {dst.relative_to(ROOT)}")
        return
    dst.parent.mkdir(parents=True, exist_ok=True)
    tmp = dst.with_suffix(dst.suffix + ".part")
    say(f"  [tải] {dst.relative_to(ROOT)}")
    with urllib.request.urlopen(url) as r, open(tmp, "wb") as f:
        total = int(r.headers.get("Content-Length") or 0)
        done = 0
        while chunk := r.read(1 << 20):
            f.write(chunk)
            done += len(chunk)
            if total:
                print(f"\r        {done / total:6.1%} của {total / 1e6:.0f} MB", end="", flush=True)
    print()
    tmp.replace(dst)


def hf_models() -> None:
    os.environ["HF_HOME"] = str(MODELS / "hf")
    os.environ.pop("HF_HUB_OFFLINE", None)
    from huggingface_hub import snapshot_download

    for repo in HF_MODELS:
        cached = MODELS / "hf" / "hub" / ("models--" + repo.replace("/", "--"))
        if (cached / "snapshots").exists() and any((cached / "snapshots").iterdir()):
            say(f"  [có rồi] {repo}")
            continue
        ref = REFERENCE / "CACHE" / "huggingface" / "hub" / cached.name
        if ref.exists():
            say(f"  [chép từ bộ tham khảo] {repo}")
            shutil.copytree(ref, cached, symlinks=False, dirs_exist_ok=True)
            continue
        say(f"  [tải] {repo}")
        snapshot_download(repo_id=repo)


def assets() -> None:
    music, sfx = ASSETS / "music-freepd", ASSETS / "sfx-kenney"
    if music.exists() and sfx.exists():
        say("  [có rồi] assets/music-freepd, assets/sfx-kenney")
        return
    ref_music, ref_sfx = REFERENCE / "TU-LIEU" / "NHAC" / "freepd", REFERENCE / "TU-LIEU" / "SFX" / "kenney"
    if ref_music.exists() and ref_sfx.exists():
        say("  [chép từ bộ tham khảo] nhạc FreePD + SFX Kenney (CC0)")
        shutil.copytree(ref_music, music, dirs_exist_ok=True)
        shutil.copytree(ref_sfx, sfx, dirs_exist_ok=True)
        return
    if not shutil.which("gh"):
        raise SystemExit(
            "Thiếu nhạc/SFX. Cài GitHub CLI (winget install --id GitHub.cli -e), đăng nhập (gh auth login) rồi chạy lại, "
            f"hoặc tự tải {ASSET_ZIP} ở trang Releases của {REPO} và giải nén vào thư mục assets/."
        )
    zip_path = ROOT / ASSET_ZIP
    if not zip_path.exists():
        say(f"  [tải] {ASSET_ZIP} từ GitHub Releases của {REPO}")
        subprocess.run(["gh", "release", "download", "assets-v1", "-R", REPO, "-p", ASSET_ZIP, "-D", str(ROOT)], check=True)
    say("  [giải nén] assets/")
    with zipfile.ZipFile(zip_path) as z:
        z.extractall(ASSETS)
    zip_path.unlink()


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    say("• Mô hình Hugging Face (chép lời, giọng Việt)")
    hf_models()
    say("• Mô hình giọng tiếng Anh/Hindi (Kokoro) và tiếng Ả Rập (Piper — giấy phép dữ liệu giọng CHƯA RÕ)")
    for dst, url in FILES.items():
        download(url, dst)
    say("• Nhạc nền + hiệu ứng âm thanh (CC0)")
    assets()
    say("✓ Đủ tài nguyên.")


if __name__ == "__main__":
    main()
