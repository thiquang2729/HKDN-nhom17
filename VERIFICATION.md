# Kết quả kiểm tra bàn giao

## Bản bổ sung Adminer

- Thêm service `adminer` dùng image `adminer:6.1.1`, cổng `127.0.0.1:8080:8080`, server mặc định `db`.
- Adminer chờ healthcheck PostgreSQL và có `restart: unless-stopped`.
- README bổ sung cách chạy toàn bộ bằng `docker compose up --build -d`, thông tin đăng nhập và cách xử lý Adminer cũ chiếm cổng.
- Phiên sửa này không có lệnh Docker trong môi trường, nên chưa chạy được `docker compose config` hoặc kiểm thử container thực tế. Các kết quả kiểm thử ứng dụng bên dưới là nội dung được giữ lại từ gói ZIP gốc, không phải kết quả chạy lại của bản sửa này.

## Kết quả được ghi trong gói ZIP gốc

Ngày 11/10/2026:
- `npm run build`: đạt (NestJS + Next.js production).
- `npm run typecheck`: đạt.
- `npm test`: 10/10 đạt; NestJS HTTP + PostgreSQL WASM/PGlite + SMTP cục bộ.
- Trình duyệt: đăng ký → OTP → đăng nhập → tài khoản → đăng xuất thành công; kiểm tra responsive 390×844 và desktop 1440×900.
- Test đăng ký trùng bao gồm xác minh OTP lần hai, xác nhận không ghi đè mật khẩu người dùng cũ.

Chưa kiểm thử chạy container Docker trong phiên bàn giao vì không truy cập được Docker runtime. Chưa gửi email qua tài khoản Gmail thật vì chưa có SMTP_USER/SMTP_PASS của chủ tài khoản. Bản chạy chính sử dụng PostgreSQL và Gmail SMTP từ .env; không có OTP cố định hoặc cơ chế bỏ qua xác minh. SMTP/PGlite giả lập chỉ nằm trong thư mục tests.

Gói ZIP không chứa .env, mật khẩu cá nhân, node_modules hoặc thư mục build. Chạy npm ci và npm run setup trước khi cấu hình Gmail theo README.md.
