# Deployment — HKDN (Thực tế triển khai)

**Cập nhật:** 2026-12-10.

```mermaid
flowchart LR
  UI["Admin / Manager / Resident"] -->|HTTPS| Proxy["Nginx (web container / reverse proxy)"]
  Proxy --> SPA["React 19 + Vite SPA (dist)"]
  Proxy -->|"/api + SSE"| API["Express 5 API + OutboxWorker (port 3000/3001)"]
  ApiPay["ApiPay Bank Webhook"] -->|"HTTPS POST /api/v1/webhooks/apipay"| API
  API --> DB[("MySQL (hkdn_db)")]
  API --> Storage["Cloudflare R2 (Private Bucket) / Local Dev"]
  API --> SMTP["SMTP Mail Server (Nodemailer)"]
```

- **Chạy local (`npm run dev`):** đồng thời khởi chạy `@hkdn/api` ở cổng `3001` và `@hkdn/web` (Vite) ở cổng `5173` (proxy `/api` → `127.0.0.1:3001`). Để nhận webhook thật từ ApiPay khi chạy local, mở HTTPS tunnel trỏ vào cổng `3001` (ví dụ `cloudflared tunnel --url http://localhost:3001`) và cấu hình URL `https://<domain>/api/v1/webhooks/apipay` trên Dashboard ApiPay.
- **Chạy Docker Compose ([compose.yaml](../../compose.yaml)):** gồm 2 container `api` (cổng nội bộ `3000`) và `web` (Nginx tại [default.conf](../../infra/nginx/default.conf), map `127.0.0.1:8180:8080`, đã cấu hình giới hạn upload cho tệp R2 và tắt buffering cho SSE). MySQL chạy ngoài container và kết nối qua `DATABASE_URL_DOCKER`. Chạy `npm run db:migrate` trước khi khởi động container.
- **Biến môi trường bắt buộc ở production:** `DATABASE_URL`, `APP_SECRET` (ổn định để giải mã CCCD), `WEB_ORIGIN` (HTTPS), `MAIL_TRANSPORT=smtp` + bộ `SMTP_*`, `R2_*` (Cloudflare R2), `APIPAY_*` (nếu bật thanh toán ngân hàng VietQR), và mặc định `ALLOW_PUBLIC_REGISTRATION=false` (tự khóa đăng ký công khai khi đã có cơ sở).
- **Sao lưu & an toàn:** sao lưu định kỳ MySQL và bucket Cloudflare R2, giữ kín `.env`, không dùng `database/internal/SETUP.md` (thiết kế PostgreSQL cũ) cho triển khai MySQL hiện hành.
