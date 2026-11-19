# Hướng dẫn dùng WocaNews — video tin tức

Mọi skill chạy trên máy này (CPU, không GPU). Có hai cách dùng:

- **Giao diện web**: `chay-web.bat` → http://127.0.0.1:5678 → **Tạo video mới** → dán link bài báo hoặc mô tả ngắn sự kiện.
  - **Máy khác trong mạng nội bộ (LAN)**: cửa sổ `chay-web.bat` in địa chỉ dạng `http://192.168.x.x:5678/?key=<mã>`. Mở link đó trên máy kia (hoặc vào `http://192.168.x.x:5678` rồi nhập **mã truy cập**), trình duyệt nhớ mã. Mã lưu ở `project/_lan_key.txt`; muốn đổi mã thì xóa file này rồi chạy lại.
  - Lần đầu Windows hỏi cho Python qua tường lửa → chọn mạng **Riêng tư (Private)** → **Cho phép**. Chỉ dùng trong mạng tin cậy (nhà/văn phòng), không mở cổng ra Internet.
  - Trên máy khác: chọn file bằng nút **Tải lên…** (file lưu ở `input/uploads/` của máy chủ); nút **Duyệt…**, đăng nhập/đăng xuất Claude chỉ dùng trên máy chủ. Video xuất ra vẫn ở máy chủ, tải về bằng nút **Tải video** trong Thư viện.
  - Chỉ chạy trên máy này: bỏ `--lan` trong `chay-web.bat` (hoặc chạy `anhwoca ui`).
- **Xóa**: video → Thư viện → mở video → **Xóa video** (vào `output/_trash`). Dự án → nút thùng rác ở đầu trang dự án — chỉ được khi dự án **không còn video** (xóa video trước). Mọi thứ xóa đều vào thùng rác, khôi phục bằng cách chuyển thư mục về chỗ cũ.
- **Dòng lệnh**: `anhwoca.cmd <lệnh>` trong thư mục dự án.

Điểm chung:

- Video dọc 9:16, 1080x1920, H.264/AAC, âm lượng chuẩn -14 LUFS.
- Tránh vùng an toàn: 15% đáy và cột nút bên phải 14%.
- Mở đầu bằng ảnh hook toàn màn hình (1,8 s), kèm `thumbnail.jpg` (1280x720) và `cover.jpg` (1080x1920).
- Phong cách `--style cutout|kawaii|mascot`. Hình vẽ bằng code, không ảnh AI.
- Chữ "Woca" chỉ in trên áo nam chính.
- `--auto` không dừng để duyệt; chỗ chưa chắc được ghi cờ vào `report.md`. Mặc định là `--review`: dừng chờ bạn duyệt.
- Kết quả nằm ở `output/<tên>/<ngôn ngữ>/`.

Thời gian chạy bên dưới đo trên máy này với các mẫu thử (CPU). Claude Code dùng lượt của bạn.

---

## Tin tức – sự kiện (CẦN MẠNG)

**Video tham khảo:** ngoài link bài báo và mô tả ngắn, có thể chọn một video tin (của kênh khác, clip quay sự kiện). Máy chép lời + lấy khung hình (offline), Claude xác định tin và nguồn gốc, tìm nguồn chính thức để kiểm chứng rồi viết kịch bản mới bằng lời của mình. Video chỉ là đầu mối, không tính là nguồn. Dòng lệnh: `anhwoca.cmd tintuc research --name <tên> --video "D:\clip.mp4"`.

**2 ngôn ngữ, chung 1 tin:** ở hộp Tạo video tin chọn cả Tiếng Việt và Tiếng Anh → Claude tìm nguồn một lần rồi viết bản thứ hai từ cùng nguồn (không tìm web lại), ra 2 dự án `<tên>` và `<tên>-en`, mỗi bản một video. Tin đã có: nút “+ Bản Tiếng Anh” trên trang dự án, hoặc `anhwoca.cmd tintuc localize <tên> --lang en`. Ảnh chọn ở bản chính, bản kia dùng chung.

**Phong cách tin** (chọn trong hộp Tạo video tin; đổi lại được ở bước Xem trước / Xuất video):
- **Hoạt hình** — như hiện tại: người dẫn hoạt hình + thẻ thông tin + bối cảnh vẽ bằng code.
- **Bản tin ảnh** — mới: ảnh có giấy phép bạn chọn (nền mờ, phóng chậm, ghi nguồn ảnh), người dẫn Woca ở nửa dưới, cảnh mở kiểu bản tin, thanh tên người, phụ đề tô chữ đang đọc, thẻ số liệu nền tối, cảnh kết câu hỏi lớn. Chọn ảnh ở bước "Nguồn & kịch bản"; câu chưa có ảnh dùng bối cảnh vẽ bằng code. Dòng lệnh: thêm `--format ban-tin`.

```bash
anhwoca.cmd tintuc research --name tin-abc --link "https://..." --duration 60
```
```bash
anhwoca.cmd tintuc research --name tin-xyz --brief "mô tả 1–3 câu" --duration 60 --tone trung-lap
```
```bash
anhwoca.cmd tintuc approve tin-abc
```
```bash
anhwoca.cmd tintuc build tin-abc
```

| Tham số | Ý nghĩa |
|---|---|
| `--link` (lặp được) / `--brief` | bài báo hoặc mô tả ngắn |
| `--duration 30\|60\|120\|180` | số chữ kịch bản tính theo tốc độ đọc (`tintuc.words_per_second`) |
| `--lang vi\|en`, `--tone trung-lap\|hai-nhe`, `--style` | ngôn ngữ · giọng điệu · phong cách |
| `--auto` (ở build) | bỏ mọi câu dựa trên thông tin chưa kiểm chứng |

- **Bước research cần mạng.** Claude Code dùng WebSearch/WebFetch để tìm và đối chiếu 2–3 nguồn độc lập. Không dùng API trả phí nào khác.
- **Kết quả research**:
  - `claims.md` dạng bảng: thông tin | nguồn | độ chắc.
  - Kịch bản theo thứ tự hook → chuyện gì → vì sao quan trọng → chưa rõ → kết + câu hỏi mời bình luận.
  - Tối đa một trích dẫn ngắn, có ghi nguồn.
- Sự kiện nhạy cảm mà nguồn chưa rõ thì **dừng hỏi bạn**, kể cả ở chế độ `--auto`.
- **Video**:
  - Người dẫn là nam chính, đứng cạnh thẻ thông tin.
  - Có dấu ngày cập nhật và thẻ nguồn ở cuối.
  - Không có chân dung người thật.
- **Thời gian**: research 2–5 phút, tùy mạng và số trang Claude đọc. Build video 60 s mất khoảng 2–3 phút (đọc kịch bản bằng TTS chiếm phần lớn).
- **Giới hạn**:
  - Chất lượng nguồn phụ thuộc kết quả tìm kiếm.
  - Ngày sự kiện lấy theo nguồn, nên vẫn cần bạn đọc lại `claims.md`.
  - Giọng đọc là TTS offline (VieNeu / Kokoro).

---
