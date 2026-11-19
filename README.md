# WocaNews

Công cụ cá nhân làm **video tin tức – sự kiện** dọc 9:16 (1080×1920) cho TikTok / Shorts / Reels: dán link bài báo hoặc mô tả ngắn → Claude Code tìm và đối chiếu 2–3 nguồn, lập bảng kiểm chứng (claims.md), viết kịch bản trung lập → giọng đọc offline → dựng video (người dẫn + bối cảnh + đồ hoạ chuyển động vẽ bằng code, ảnh thật có giấy phép do bạn chọn) → thumbnail, phụ đề, SEO, báo cáo.

Tách từ AnhWoca Video Studio (D:\WocaSkillVideo) ngày 2026-11-14, chỉ giữ phần tin tức. Dùng cá nhân, không thương mại.

## Chạy
- **`chay-web.bat`** → http://127.0.0.1:5678 (cùng cổng với Woca Video Studio — không chạy hai cái cùng lúc).
- Dòng lệnh: `anhwoca.cmd tintuc research --name <tên> --link <url> [--duration 60]` → duyệt → `anhwoca.cmd tintuc approve <tên>` → `anhwoca.cmd tintuc build <tên>`.

## Cần gì
- Python 3.12 (.venv có sẵn), Node.js (studio/node_modules có sẵn), FFmpeg.
- Claude Code (lệnh `claude`) đã đăng nhập — bước tìm nguồn + viết kịch bản CẦN MẠNG và dùng lượt Claude của bạn.
- Mô hình offline trong `models/`: faster-whisper, VieNeu-TTS (vi), Kokoro-82M (en).

Hướng dẫn chi tiết: `docs/huong-dan.md`. Tham khảo kỹ thuật ainius.net: `docs/tham-khao-ainius.md`.
