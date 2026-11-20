# Dùng WocaNews từ internet (chỉ mình bạn)

`chay_web_online.bat` mở WocaNews ra internet qua **đường hầm Cloudflare** (`cloudflared`, miễn phí). Không cần mở cổng modem,
có HTTPS sẵn, máy WocaNews không lộ IP nhà.

## Bảo vệ
- Từ internet phải nhập **mã online** riêng (16 ký tự, `project/_online_key.txt`, khác mã LAN). Đổi mã: xóa file rồi chạy lại.
- Sai 5 lần trong 15 phút → khóa địa chỉ đó 30 phút; cả máy sai 30 lần/giờ → khóa mọi lần nhập 1 giờ.
- Cookie đăng nhập chỉ gửi qua HTTPS, nhớ 30 ngày.
- Việc chỉ làm trên máy chủ (đăng nhập/xuất Claude, hộp chọn file) bị chặn từ internet.
- Ai có mã là dùng được mọi thứ (tạo video, "Gửi cho Claude" tốn lượt của bạn) → không gửi mã cho người khác.
- Chưa chạy `chay_web_online.bat` (chỉ chạy `chay-web.bat`) → mọi truy cập qua đường hầm bị từ chối.

## Cách 1 — nhanh, không cần tài khoản (địa chỉ ngẫu nhiên)
1. Cài một lần: `winget install --id Cloudflare.cloudflared`
2. Đóng `chay-web.bat` nếu đang mở, chạy `chay_web_online.bat`.
3. Cửa sổ hiện địa chỉ `https://<tên-ngẫu-nhiên>.trycloudflare.com` → mở trên điện thoại/máy khác, nhập mã online
   (in trong cửa sổ "WocaNews may chu").
Địa chỉ đổi mỗi lần chạy lại.

## Cách 2 — tên miền riêng `woca.pccuchi.com` (địa chỉ cố định)
Cần tên miền `pccuchi.com` dùng DNS của Cloudflare (tài khoản miễn phí):
1. Tạo tài khoản cloudflare.com → Add site `pccuchi.com` → Cloudflare chép sẵn bản ghi DNS hiện có (kiểm tra bản ghi A của
   `pccuchi.com` vẫn trỏ về IP nhà để web trên máy host chạy như cũ) → đổi nameserver ở nơi mua tên miền theo hướng dẫn.
2. Trên máy WocaNews (PowerShell):
   ```
   cloudflared tunnel login
   cloudflared tunnel create woca
   cloudflared tunnel route dns woca woca.pccuchi.com
   ```
3. Tạo file `%USERPROFILE%\.cloudflared\config.yml`:
   ```
   tunnel: woca
   credentials-file: C:\Users\<tên>\.cloudflared\<mã-đường-hầm>.json
   ingress:
     - hostname: woca.pccuchi.com
       service: http://127.0.0.1:5678
     - service: http_status:404
   ```
4. Ghi chữ `woca` vào file `project/_tunnel.txt` → từ nay `chay_web_online.bat` dùng `https://woca.pccuchi.com`.
5. (Tùy chọn, an toàn thêm một lớp) Cloudflare Zero Trust → Access → Application cho `woca.pccuchi.com`, chỉ cho email của bạn
   (mã gửi qua email) — người lạ không tới được trang nhập mã.

## Vì sao không dùng cổng 80 đang mở sẵn
Cổng 80 đang chuyển tới máy host `pccuchi.com` và là **HTTP không mã hóa**: mã truy cập + cookie đi trên internet ở dạng chữ
trần, ai nghe lén đường truyền là lấy được. Muốn dùng phải cài proxy ngược trên máy host + HTTPS (cổng 443) — phức tạp và
lộ IP nhà. Đường hầm Cloudflare tránh được cả hai.
