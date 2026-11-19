---
name: video-tin-tuc-su-kien
description: Làm video TIN TỨC – SỰ KIỆN ngắn dọc 9:16 cho Woca Video Studio từ link bài báo hoặc mô tả ngắn 1–3 câu — CẦN MẠNG: Claude tìm và đối chiếu 2–3 nguồn độc lập, lập claims.md (thông tin | nguồn | độ chắc), viết kịch bản bằng lời mình theo hook → chuyện gì → vì sao quan trọng → chưa rõ → kết + câu hỏi bình luận, tối đa một trích dẫn ngắn có nguồn, trung lập với chủ đề nhạy cảm; người dẫn = nam chính cạnh thẻ thông tin, dấu ngày, thẻ nguồn cuối video. Dùng khi người dùng nói "làm video tin tức", "tóm tắt sự kiện này thành video", "làm clip tin từ link báo này", "video điểm tin 60 giây". Không dùng cho video parody, học từ vựng, edit video quay thật hay file ghi âm.
---

# Tin tức – sự kiện (v1.0)

**Cần mạng** ở bước research: Claude Code (`claude -p`) dùng WebSearch/WebFetch, chỉ để tìm và đọc nguồn. Không dùng API trả phí nào khác. Bước dựng chạy offline: TTS VieNeu/Kokoro, whisper căn chữ, Remotion.

## Quy trình
1. `anhwoca tintuc research --name <tên> (--link URL … | --brief "1–3 câu") [--duration 30|60|120|180] [--lang vi|en] [--tone trung-lap|hai-nhe|sieu-hai] [--article-file bai.txt] [--ending "…" | --context "…"] [--image a.jpg --image b.jpg --image-credit "…"] [--style …]`
   - Claude viết `project/<tên>/script.json` gồm:
     - `sources` (2–3 nguồn độc lập, có ngày đăng).
     - `claims` (verified / likely / unverified).
     - `lines` theo 5 phần, mỗi câu có `card` (tiêu đề, ≤ 3 ý, sticker, nguồn).
     - `quote` (≤ 1), `question`, hook, thumb_title, title, description, hashtag 3 tầng, `uncertain`.
   - Pipeline tự kiểm:
     - Đủ nguồn.
     - Trích dẫn ≤ 1 và ≤ `tintuc.max_quote_words` chữ.
     - Đủ và đúng thứ tự phần.
     - Thông tin chưa kiểm chứng chỉ được nằm ở phần "unclear".
     - Không có chữ thương hiệu.
   - Pipeline sinh `claims.md`.
   - Sự kiện nhạy cảm (`tintuc.sensitive_topics`) mà nguồn chưa rõ: Claude đặt `stop: true` → **DỪNG hỏi người dùng**, kể cả khi `--auto`.
   - **Dừng** để duyệt `claims.md` + kịch bản. Trên giao diện có bước "Nguồn & kịch bản": sửa câu, thẻ, độ chắc.
2. `anhwoca tintuc approve <tên>`
3. `anhwoca tintuc build <tên> [--style …] [--auto]`
   - Đọc từng câu bằng giọng nam chính của nước, offline.
   - Phụ đề theo mốc chữ, 2–4 chữ một nhóm.
   - Mỗi câu một thẻ thông tin, có nguồn khi nêu số liệu.
   - Dấu ngày "Cập nhật dd/mm/yyyy" và thẻ "Nguồn" ở phần kết.
   - Nhạc FreePD CC0 nhẹ (`tintuc.music.moods`).
   - `--auto`: bỏ mọi câu dựa trên thông tin chưa kiểm chứng, ghi vào report.

## Đầu ra `output/<tên>/<lang>/`
`final.mp4`, `subtitles.srt`, `script.json` (kịch bản + mốc từng câu), `claims.md`, `seo.txt` (có dòng nguồn + câu hỏi bình luận), `report.md`, `thumbnail.jpg`, `cover.jpg`.

## Quy tắc biên tập
- Viết lại bằng lời mình, không chép câu báo. Tối đa một trích dẫn ngắn, nguyên văn, có nguồn. Không bịa trích dẫn.
- Thông tin "likely" nói kèm "theo <nguồn>". Thông tin "unverified" không nói như sự thật.
- Trung lập với chính trị, tôn giáo và vụ việc đang điều tra. Không suy đoán, không nêu tên người bị tình nghi.
- Không chân dung người thật nhận diện được. Chỉ có người dẫn (nam chính vẽ bằng code), thẻ chữ và sticker.
- Chữ "Woca" chỉ trên áo người dẫn.

## Mã nguồn
- Pipeline: `pipeline/tintuc.py`.
- Remotion: `studio/src/voice/VoiceStory.tsx` (chế độ mix + `dateStamp` + `sources`).
- Web: `studio/web/src/real/NewsStep.tsx`.

## Đã thử
- Chế độ mô tả ngắn: "Mưa sao băng Sư Tử 2026", 60 s. Kết quả 3 nguồn (RMG, Star Walk, Farmers' Almanac), 10 thông tin, 2 thông tin chưa kiểm chứng chỉ ở phần "chưa rõ".
- Chế độ link: chờ người dùng đưa link bài báo. Chạy với `--link`, giữ chế độ `--review`.

## Giới hạn
- Phụ thuộc kết quả tìm kiếm của Claude. Nguồn tiếng Việt về sự kiện quốc tế có thể ít.
- Ngày và giờ sự kiện lấy theo nguồn, nên cần người đọc lại `claims.md`.
- Giọng đọc là TTS offline (không phải giọng người).

## Đồ họa + ảnh thật (giai đoạn B)
- Mỗi câu có thể kèm `beat` (đồ họa chuyển động: tiêu đề, bộ đếm, danh sách, trước/sau, trích dẫn, thanh so sánh, biểu tượng, kêu gọi bình luận, **ảnh thật**). Toàn khung ≤ 50% thời lượng.
- Ảnh thật: Claude chỉ ghi từ khóa tiếng Anh (cảnh/vật/địa điểm, KHÔNG chân dung người). Bước research tìm 4 ảnh ứng viên (Wikimedia Commons + Openverse, chỉ CC0/phạm vi công cộng/CC BY); bạn chọn ở giao diện; bước dựng mới tải ảnh đã chọn, hiện dòng "Ảnh: tác giả · nguồn · giấy phép" trên hình và ghi vào report.md.

## Phong cách tin (2026-11-14) — chọn khi tạo, đổi được khi dựng
Cùng nguồn, kiểm chứng, kịch bản, giọng đọc; chỉ khác phần HÌNH. `project.json` → `"format"`.
- **`hoat-hinh` — Hoạt hình** (mặc định, như cũ): người dẫn hoạt hình áo Woca + thẻ thông tin + bối cảnh vẽ bằng code → composition `VoiceStory`.
- **`ban-tin` — Bản tin ảnh** (kỹ thuật học từ ainius.net, `docs/tham-khao-ainius.md`) → composition `BanTin` (`studio/src/news/BanTin.tsx`):
  - mỗi câu một khung hình: ảnh CÓ GIẤY PHÉP bạn chọn (Commons/Openverse) ở nửa trên + chính ảnh đó phóng to làm mờ phủ nền, phóng/trượt chậm, dòng "Ảnh: tác giả · giấy phép"; câu không có ảnh dùng lại ảnh gần nhất (≤ 2 câu) rồi tới bối cảnh vẽ bằng code (+ thời tiết);
  - cảnh mở 3,6 s (thay ảnh hook): nhãn chuyên mục + tiêu đề in hoa nghiêng + "Nguồn · ngày"; dòng nguồn trên cùng mỗi khung;
  - thanh tên (chỉ chữ) khi câu có `person` {name, role} — không dùng cho nghi phạm, nạn nhân, trẻ em;
  - phụ đề 1 dòng nền tối, chữ đang đọc trên nền cam; đồ họa số liệu = gói đồ họa với bảng màu tối; tiếng vút mỗi lần đổi khung;
  - cảnh kết: câu hỏi cỡ lớn + danh sách nguồn + chuyên mục.
  - người dẫn Woca (nam chính, nửa người, áo có chữ thương hiệu) ở vùng trống nửa dưới, nhép miệng theo giọng, trượt lên sau cảnh mở, ẩn khi có đồ họa toàn khung, vẫy tay ở cảnh kết (thêm 2026-11-19).
  - Kịch bản Bản tin ảnh thêm: `category`, `headline`, `person` từng câu, beat `photo` cho 50–70% số câu (prompt `BANTIN_RULE`).
- Lệnh: `anhwoca tintuc research … --format ban-tin`; đổi khi dựng: `anhwoca tintuc build <tên> --format hoat-hinh|ban-tin`. Giao diện: hộp Tạo video tin ("Phong cách tin"), bước Xem trước / Xuất video (chọn lại rồi bấm Dựng lại / Xuất video). "Nét vẽ" (cutout/kawaii/mascot) là lựa chọn riêng.
- Rào an toàn chung (mọi phong cách, bằng code): `fact_guard` — mọi con số trong câu/thẻ/đồ họa phải có trong claims (bỏ qua mã dính chữ như PC07), tên ở thanh tên phải có trong claims/nguồn → cờ trong report.md.
- Không dùng ảnh trong bài báo (bản quyền của tòa soạn) — chỉ ảnh có giấy phép đã chọn.

## 2 ngôn ngữ, chung 1 tin (2026-11-19)
- Hộp Tạo video tin: chọn cả **Tiếng Việt** và **Tiếng Anh** → 2 video. Dòng lệnh: `anhwoca tintuc research --name <tên> --lang vi --also en …`.
- Claude tìm nguồn + kiểm chứng MỘT lần ở ngôn ngữ chính (dự án `<tên>`), rồi `tintuc.localize` viết bản kia vào dự án `<tên>-<mã>` từ CÙNG nguồn + claims (KHÔNG tìm web, prompt `LOCALIZE_PROMPT`): giữ nguyên sources, claim id/độ chắc, số câu + thứ tự, bối cảnh, mẫu đồ họa, ứng viên ảnh; viết lại câu đọc/thẻ/SEO tự nhiên cho người xem ngôn ngữ đó; trích dẫn không cùng ngôn ngữ → dịch + `translated: true`.
- `project.json.pair = {main, langs: {vi: <tên>, en: <tên>-en}}`. Mỗi bản duyệt + dựng riêng (người dẫn, giọng, dấu ngày, nhãn theo nước). Ảnh: chọn ở BẢN CHÍNH, bản phụ tự dùng khi dựng (`_sync_photo_picks`).
- Tin đã có: nút “+ Bản Tiếng Anh/Việt” trên trang dự án (việc `real_localize`) hoặc `anhwoca tintuc localize <tên> --lang en`. Nút “Bản … →” để chuyển qua lại giữa hai bản. Chế độ tự động: research (2 ngôn ngữ) → dựng lần lượt cả hai.

## Đầu vào thứ ba: video tham khảo (2026-11-19)
- Hộp Tạo video tin: ô "Video tham khảo" (Duyệt… trên máy chủ / Tải lên… từ máy khác) cạnh Đường dẫn bài báo và Mô tả ngắn. Dòng lệnh: `anhwoca tintuc research --name <tên> --video "<file.mp4>" [--link …] [--brief …]`.
- `tintuc.analyze_video` (học từ skill làm lại video): tách tiếng → chép lời bằng whisper `asr.analyze_model` (offline, bỏ câu whisper bịa) + ≤ 16 khung hình (mốc chuyển cảnh + rải đều) → `project/<tên>/ref/` (transcript.txt/json, frames/, contact.jpg). Video KHÔNG chép vào dự án.
- Prompt research thêm `VIDEO_RULE`: Claude đọc lời + Read ảnh ghép (logo kênh, chữ trên màn hình) → xác định sự kiện + nguồn gốc → tìm bài gốc + nguồn CHÍNH THỨC; video không tính là nguồn; điều video nói khác nguồn → chỉ ở unclear; ghi `ref_video {event, origin, claims_in_video, mismatch}`; không xác định được → stop.
- Tự kiểm `ref_similarity`: câu nào giống lời video ≥ 60% → cờ (phải viết bằng lời của mình). `mismatch` → cờ. report.md ghi video tham khảo là đầu mối, không phải nguồn.
