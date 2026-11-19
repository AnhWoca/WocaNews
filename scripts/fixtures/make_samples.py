"""TẠO MẪU THỬ TỔNG HỢP (không phải video/ghi âm thật) cho skill edit-video-quay-that và video-tu-file-thu-am.

- Giọng: VieNeu-TTS offline, có chèn từ đệm ("ờ", "ừm", "à", "kiểu") và khoảng lặng dài để thử bộ cắt.
- Hình (chỉ cho mẫu quay-that): một người nói vẽ bằng Pillow (đầu, tóc, áo trơn — KHÔNG có chữ), miệng mấp máy theo âm lượng,
  máy quay rung nhẹ; nền phòng hơi tối/ám màu để thử chỉnh màu.
Chạy:  .venv\\Scripts\\python scripts/fixtures/make_samples.py   → input/mau-thu/quay-that-mau.mp4, input/mau-thu/thu-am-mau.wav
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from pipeline import media  # noqa: E402
from pipeline.config import load_config  # noqa: E402
from pipeline.speech import synth  # noqa: E402

SR = media.SR
OUT = ROOT / "input" / "mau-thu"

TALK = [  # (câu, nghỉ sau câu tính bằng giây)
    ("Chào mọi người.", 0.25), ("Ờ", 1.1),
    ("Hôm nay mình chia sẻ ba mẹo học tiếng Anh mỗi ngày mà không thấy chán.", 0.3), ("ừm", 0.35),
    ("Mẹo thứ nhất: học mười lăm phút mỗi sáng, ngay sau khi thức dậy.", 1.3),
    ("Kiểu", 0.4), ("đừng học dồn vào cuối tuần, não sẽ quên rất nhanh.", 0.3),
    ("Mẹo thứ hai: nghe podcast khi đi xe buýt hoặc lúc nấu cơm.", 0.25), ("à", 0.4),
    ("Mẹo thứ ba, và là mẹo quan trọng nhất: nói to một mình trước gương.", 0.9),
    ("Nghe thì buồn cười, nhưng mình thích kiểu học này vì nó hiệu quả thật sự.", 0.35),
    ("Bạn đã thử mẹo nào chưa? Bình luận cho mình biết nhé!", 0.6),
]

VOICE_TALK = [  # mẫu ghi âm: một bài nói dài hơn, nhiều ý (để chia cảnh)
    ("Bạn có biết vì sao buổi sáng uống một cốc nước lại tốt không?", 0.3), ("Ừm", 0.9),
    ("Sau một đêm ngủ dài, cơ thể mất khá nhiều nước qua hơi thở và mồ hôi.", 0.35),
    ("Một cốc nước ấm giúp bạn tỉnh táo hơn và hệ tiêu hóa bắt đầu làm việc nhẹ nhàng.", 1.2),
    ("Ờ", 0.4), ("điều thứ hai là vận động nhẹ năm phút.", 0.3),
    ("Bạn không cần chạy bộ, chỉ cần vươn vai, xoay cổ, đi lại quanh phòng.", 0.3), ("à", 0.35),
    ("Máu lưu thông tốt hơn nên đầu óc sáng suốt hơn.", 1.0),
    ("Điều thứ ba: tránh xem điện thoại ngay khi vừa mở mắt.", 0.3),
    ("Thông báo dồn dập làm bạn căng thẳng trước cả khi ngày mới bắt đầu.", 0.4),
    ("Hãy thử ba thói quen này trong một tuần và cảm nhận sự khác biệt nhé.", 0.6),
]


def speech(cfg, lines, voice: str, cache: Path) -> tuple[np.ndarray, list[tuple[float, float]]]:
    parts, spans, t = [np.zeros(int(0.5 * SR), np.float32)], [], 0.5
    for text, gap in lines:
        a = media.load_wav(synth(cfg, text, voice, cache))
        nz = np.where(np.abs(a) > 0.01)[0]
        if len(nz):
            a = a[max(0, nz[0] - 800) : nz[-1] + 1600]
        spans.append((t, t + len(a) / SR))
        parts += [a, np.zeros(int(gap * SR), np.float32)]
        t += len(a) / SR + gap
    a = np.concatenate(parts)
    a = a / (np.abs(a).max() + 1e-9) * 0.6
    # tiếng ồn phòng nhẹ (để thử khử ồn)
    rng = np.random.default_rng(7)
    a = a + rng.normal(0, 0.003, len(a)).astype(np.float32)
    return a.astype(np.float32), spans


def draw_video(audio: np.ndarray, out: Path, w: int = 720, h: int = 1280, fps: int = 30) -> None:
    from PIL import Image, ImageDraw

    n = int(len(audio) / SR * fps)
    hop = SR // fps
    env = np.array([np.sqrt(np.mean(audio[i * hop : (i + 1) * hop] ** 2)) for i in range(n)])
    env = np.clip(env / (env.max() + 1e-9) * 1.6, 0, 1)
    # nền phòng (hơi tối, ám xanh) — vẽ 1 lần
    bg = Image.new("RGB", (w + 40, h + 40), (70, 78, 92))
    d = ImageDraw.Draw(bg)
    d.rectangle([0, int(h * 0.72), w + 40, h + 40], fill=(58, 52, 50))
    d.rectangle([60, 120, 300, 420], fill=(96, 110, 128))  # cửa sổ
    d.line([180, 120, 180, 420], fill=(70, 78, 92), width=8)
    d.rectangle([w - 220, 260, w - 80, 700], fill=(88, 70, 60))  # tủ sách
    for k in range(5):
        d.rectangle([w - 210, 280 + k * 84, w - 90, 330 + k * 84], fill=[(150, 60, 60), (60, 120, 90), (180, 150, 70), (70, 90, 150), (130, 90, 140)][k])
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(fps), "-i", "-",
                          "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-preset", "veryfast", str(out)], stdin=subprocess.PIPE)
    cx, cy = w // 2, int(h * 0.36)
    for i in range(n):
        t = i / fps
        sx, sy = int(20 + 6 * np.sin(t * 1.3)), int(20 + 4 * np.sin(t * 0.9 + 1))  # rung tay
        im = bg.crop((sx, sy, sx + w, sy + h))
        d = ImageDraw.Draw(im)
        bob = int(6 * np.sin(t * 2.1))
        # thân + áo trơn (không chữ)
        d.rounded_rectangle([cx - 230, cy + 190 + bob, cx + 230, h + 60], radius=120, fill=(196, 88, 64))
        d.rectangle([cx - 45, cy + 130 + bob, cx + 45, cy + 210 + bob], fill=(226, 176, 138))  # cổ
        # đầu
        d.ellipse([cx - 135, cy - 170 + bob, cx + 135, cy + 175 + bob], fill=(232, 182, 140))
        d.chord([cx - 145, cy - 190 + bob, cx + 145, cy + 40 + bob], 180, 360, fill=(36, 28, 26))  # tóc
        d.ellipse([cx - 150, cy - 10 + bob, cx - 118, cy + 50 + bob], fill=(222, 170, 130))  # tai
        d.ellipse([cx + 118, cy - 10 + bob, cx + 150, cy + 50 + bob], fill=(222, 170, 130))
        blink = (t % 3.7) < 0.12
        for ex in (-55, 55):
            if blink:
                d.line([cx + ex - 16, cy + 10 + bob, cx + ex + 16, cy + 10 + bob], fill=(30, 24, 24), width=5)
            else:
                d.ellipse([cx + ex - 13, cy - 2 + bob, cx + ex + 13, cy + 24 + bob], fill=(30, 24, 24))
        d.arc([cx - 80, cy - 40 + bob, cx - 30, cy - 20 + bob], 200, 340, fill=(40, 30, 28), width=6)
        d.arc([cx + 30, cy - 40 + bob, cx + 80, cy - 20 + bob], 200, 340, fill=(40, 30, 28), width=6)
        m = env[i]
        d.ellipse([cx - 40, cy + 80 + bob - m * 10, cx + 40, cy + 92 + bob + m * 34], fill=(120, 40, 40))
        p.stdin.write(im.tobytes())
    p.stdin.close()
    p.wait()


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    cfg = load_config()
    OUT.mkdir(parents=True, exist_ok=True)
    cache = ROOT / "project" / "_fixtures_tts"
    cache.mkdir(parents=True, exist_ok=True)
    a, _ = speech(cfg, TALK, "Hải Đăng", cache)
    wav = media.save_wav(OUT / "_talk.wav", a)
    silent = OUT / "_talk_video.mp4"
    draw_video(a, silent)
    media.run(["ffmpeg", "-v", "error", "-y", "-i", str(silent), "-i", str(wav), "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
               "-shortest", str(OUT / "quay-that-mau.mp4")])
    silent.unlink()
    wav.unlink()
    b, _ = speech(cfg, VOICE_TALK, "Ngọc Huyền", cache)
    media.save_wav(OUT / "thu-am-mau.wav", b)
    (OUT / "README.md").write_text(
        "# Mẫu thử TỔNG HỢP\n\nHai file trong thư mục này do `scripts/fixtures/make_samples.py` tạo ra để chạy thử skill khi chưa có "
        "video/ghi âm thật: giọng VieNeu-TTS (máy đọc), người nói vẽ bằng code. Không phải dữ liệu thật — kết quả thật cần thử lại "
        "với video/ghi âm của bạn.\n", encoding="utf-8")
    print("✓", OUT / "quay-that-mau.mp4", OUT / "thu-am-mau.wav")


if __name__ == "__main__":
    main()
