# Phân tích kỹ thuật ainius.net (video tin tức) — 2026-11-14

Nguồn: trang công khai, bảng giá, chính sách bảo mật nằm trong mã trang, trang Bộ công cụ (đã đăng nhập),
6 video mẫu trên trang chủ và 1 video bạn đã tạo (31 s, tin Chủ tịch UBND TP.HCM). **Chưa dùng lượt tạo nào.**

## 1. Họ dùng nền tảng gì (theo chính sách bảo mật của chính họ)

| Phần việc | Nhà cung cấp | Trả phí? |
|---|---|---|
| Viết kịch bản, sửa video | **DeepSeek** (mô hình mở) qua **OpenRouter** (chạy trên DeepInfra…) | Có — tính theo token |
| Viết + kiểm tra hình ảnh (AI nhìn ảnh) | **Google Gemini** | Có (API) |
| Kiểm chất lượng + đối chiếu sự thật kịch bản | **TypeSafe (Jev)** | Có |
| Giọng đọc | **ElevenLabs** (nhiều key, có trang quản lý key/mức dùng; "95 giọng Việt 3 miền", có tạo giọng riêng) | Có — đắt nhất trong chuỗi |
| Tải bài báo từ link | **Firecrawl** | Có (có gói miễn phí nhỏ) |
| Ảnh kho / minh hoạ | **Pexels** (+ Wikimedia, ảnh trong bài, "chủ thể": nhân vật/địa danh) | Miễn phí |
| Máy chủ, CSDL, lưu file | Google Cloud Run + Cloud SQL + Cloud Storage (Singapore), Firebase Auth/Hosting | Có |
| Dựng video | **"Máy render của chúng tôi" đặt ở Việt Nam** (GPU render; Medium ~3–4 phút, Max ~12–13 phút) | Tự vận hành |
| Thanh toán | SePay (VietQR, VND), Dodo Payments (USD) | Phí giao dịch |
| Quảng cáo/đo lường | Meta Pixel, TikTok Pixel, Google Ads/Analytics, Cloudflare Turnstile | — |

Giao diện: SPA Vite/React (`/assets/index-*.js`), API `ainius-api-*.a.run.app`, video trả về qua link ký hạn Google Cloud Storage.

**Kết luận chi phí:** toàn bộ chuỗi AI của họ là API TRẢ PHÍ (OpenRouter, Gemini, ElevenLabs, TypeSafe, Firecrawl).
Giá bán: Miễn phí 5 credit (720p, watermark, ≤ 60 s); Lite 49.000 ₫/20 credit; Standard 199.000 ₫/120 credit (1080p, 90 s,
brand kit, sửa bằng lời); Advanced 1.290.000 ₫/90 ngày. Video 30 s = 2 credit (Medium) / ~5 credit (Max) → ~2.000–4.900 ₫/video.

## 2. Kỹ thuật dựng (quan sát trên video)

Họ KHÔNG dùng nhân vật hoạt hình — video là **ảnh thật + đồ hoạ chữ**, kiểu bản tin mạng xã hội:

1. **Cảnh mở (≈ 4 s)**: ảnh chính của bài ở nửa trên, nhãn chuyên mục (ô màu "CÔNG NGHỆ", "THỜI SỰ"), tiêu đề in hoa đậm
   nghiêng 2 dòng + gạch nhấn, dòng "NGUỒN: <báo> · <ngày>" góc trên. Có 12 "dạng cảnh mở đầu": bản tin, khung mờ, thanh
   ngang TV, thẻ bo góc, băng chạy, sọc dọc, ảnh in, điện ảnh, bìa tạp chí, cắt chéo, hai tông.
2. **Ảnh ngang trong khung dọc**: ảnh đặt ở trên, phần còn lại là **chính ảnh đó phóng to + làm mờ** (blur fill); ảnh chuyển
   động nhẹ (Ken Burns: phóng/trượt chậm), "hiệu ứng ảnh" = ánh sáng/màu/tiêu điểm.
3. **Phụ đề**: 1 dòng ngắn trên nền tối bo góc, **tô màu cam đúng chữ đang đọc** (karaoke từng chữ), nằm giữa khung.
4. **Dòng nguồn trên từng ảnh** ("Nguồn: owebsite-cdn.ubtrobot.com", "Ảnh: VnExpress").
5. **Thanh tên người** (lower third) khi nhắc tới nhân vật: "Lê Quốc Phong".
6. **Đồ hoạ số liệu**: thẻ "Con số nổi bật" (700 / hộ dân, 30% / năng lượng — khối màu lớn), biểu đồ cột/tròn, danh sách
   3–6 ý, dòng thời gian, sơ đồ nhân quả, so sánh 2 phía.
7. **"Tô chữ trong bài"** (mới): chụp trang báo, tô câu đang được đọc.
8. **Cảnh kết**: nền tối, câu hỏi gợi bình luận cỡ lớn ("Ai vẫn dẫn dắt bản tin?", "Người dân đã sẵn sàng đón nhận chưa?"),
   nhãn chuyên mục + tiêu đề nhỏ góc trên. Bản miễn phí có watermark "Video làm bởi ainius.net".
9. Nhạc nền hợp tông, tiếng vút khi chuyển cảnh, nhãn AI.

**Quy trình ("bầy agent")**: tiền kỳ tuần tự — thu thập tin → cốt truyện → kịch bản → khung hình (storyboard) → fact-check
→ góc nhìn → phong cách; vật liệu song song — hình ảnh, giọng, nhạc, motion, chuyển cảnh, SFX → GPU render.
"Rào an toàn" luôn bật: **Đúng người** (không đưa ảnh sai người — Gemini nhìn ảnh để kiểm), **Kiểm số liệu** (số và tên
phải có trong nguồn), **Nhãn AI**. Có chế độ "Duyệt trước khi dựng" (xem storyboard rồi mới dựng).

## 3. So với skill tin tức của Woca hiện tại

| | ainius | Woca (video-tin-tuc-su-kien) |
|---|---|---|
| Hình chính | Ảnh thật trong bài báo (bản quyền thuộc toà soạn — họ tự ghi là không cấp phép được) | Người dẫn hoạt hình + bối cảnh vẽ bằng code + ảnh CC0/CC BY đã duyệt |
| Kịch bản / kiểm chứng | DeepSeek + TypeSafe + Gemini (trả phí) | Claude Code trên máy (tài khoản của bạn), claims.md 2–3 nguồn |
| Giọng | ElevenLabs (trả phí) | VieNeu / Kokoro offline, miễn phí |
| Dựng | GPU riêng | Remotion trên máy, miễn phí |
| Đồ hoạ số liệu | 6 loại | 12 mẫu chuyển động (counter, bars, compare, steps…) |

## 4. Có thể học lại (miễn phí, offline, không phạm quy tắc của dự án)

1. **Cảnh mở kiểu bản tin**: nhãn chuyên mục + tiêu đề in hoa 2 dòng + dòng "Nguồn · ngày"; làm 6–12 biến thể (thanh TV,
   băng chạy, bìa tạp chí, cắt chéo, hai tông…) chọn theo video.
2. **Khung ảnh blur-fill + Ken Burns** cho ảnh ngang (ảnh CC/được phép, ảnh người dùng tải lên).
3. **Phụ đề tô đúng chữ đang đọc** (đã có mốc chữ từ whisper) — kiểu ô tối 1 dòng.
4. **Thanh tên người** (lower third) khi kịch bản nhắc nhân vật/chức danh.
5. **Thẻ "Con số nổi bật"**, dòng thời gian, sơ đồ nhân quả (bổ sung vào gói đồ hoạ).
6. **Cảnh kết câu hỏi cỡ lớn** + nhãn chuyên mục.
7. **Rào kiểm số liệu/tên**: mọi con số + tên riêng trong kịch bản phải có trong claims.md (kiểm bằng code, không tốn Claude).
8. **Duyệt storyboard trước khi dựng** (đã có bước duyệt kịch bản — thêm xem trước phân cảnh).

## 5. Lượt tạo thử (link Tuổi Trẻ "phiên chợ 0 đồng", Medium 30 s, bật "Duyệt trước khi dựng")

- Các trạng thái việc: Hàng đợi → Chuẩn bị → **Chờ bạn duyệt** → Đang dựng tiếp → Sẵn sàng kết xuất → Dựng video → Hoàn tất.
- Trước khi gửi có Cloudflare Turnstile ("Verify you are human"). Form có thêm 4 ô định hướng: Người xem, Góc kể, Giọng điệu, Câu kết (≤ 500 chữ); họ ghi "không tự tìm thêm số liệu ngoài bài".
- Video 29,7 s: cảnh mở 4 s (ảnh bài + nhãn chuyên mục + tiêu đề in hoa), sau đó toàn ảnh trong bài, nền mờ cùng ảnh, thanh tên "Ông Hờ Pá Pó", phụ đề tô chữ đang đọc, watermark. Không có đồ hoạ số liệu trong video này (bài ít số).
- Tính năng thêm: "Mỗi sáng 7:00 làm sẵn 1 video từ tin nóng nhất" theo chủ đề (Tin nóng, Công nghệ, Kinh tế – tài chính, Thể thao).

Không nên chép: dùng ảnh trong bài báo không có giấy phép (rủi ro bản quyền, ainius cũng tự nhận không cấp phép được),
và chuỗi API trả phí.
