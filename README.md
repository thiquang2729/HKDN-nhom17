# HKDN — Hệ thống quản lý nhà trọ / tòa nhà nội bộ

**Cập nhật:** 2026-12-10. Project chạy trực tiếp với **MySQL (`localhost:3306`, database `hkdn_db`)**, kiến trúc modular monolith.

- **Backend:** TypeScript, Node.js (`22.12+` / `24+`), **Express 5**, **Prisma 6** (`provider = "mysql"`, 29 models, 18 migrations), HTTP `/api/v1`.
- **Frontend:** TypeScript, **React 19**, **Vite 8**, **Tailwind CSS 4**, **React Router 7**, **TanStack Query 5**, **Recharts 3**, bộ UI **shadcn** (`@base-ui/react`, `react-aria-components`, `radix-ui` cho `Bubble`) và font **Be Vietnam Pro**.
- **Lưu trữ tệp:** **Cloudflare R2** (Private Bucket + Presigned GET URL) ở production, tự động fallback sang **Local Object Storage** (`.local/uploads` + signed URL HMAC) khi chạy dev nếu chưa cấu hình R2.
- **Thanh toán ngân hàng:** Tích hợp **ApiPay VietQR & Webhook tự động gạch nợ** cho hóa đơn cư dân, song song với thu tiền mặt / chuyển khoản thủ công.
- **Realtime & Nền:** **SSE** cho **Chat 2 chiều theo phòng** (`RoomChatWidget`) và **Thông báo quản trị realtime** (`AdminNotificationsBell`); **OutboxWorker in-process** gửi email qua **Nodemailer (SMTP)** và tự động thu hồi thông báo hết hạn.

## Chạy local

Yêu cầu Node.js `22.12+` (hoặc `24+`) và MySQL đang chạy với database `hkdn_db` đã tồn tại.

```powershell
cd <thư_mục_dự_án>\HKDN
npm ci
npm run setup:local
# Kiểm tra/điền biến môi trường trong .env (DATABASE_URL, APP_SECRET, SMTP, R2, APIPAY nếu dùng)
npm run db:generate
npm run db:migrate
npm run dev
```

- **Web (Vite):** `http://127.0.0.1:5173` (proxy `/api` và `/health` sang API)
- **API (Express 5):** `http://127.0.0.1:3001/health/ready`
- Không chạy `npm run dev` trùng nếu hai cổng `5173` và `3001` đã có phiên chạy.

## Các cổng & đường dẫn chính

### 1. Xác thực & chung
- `/dang-nhap`: Đăng nhập (bố cục 2 cột `login-02`).
- `/dang-ky` & `/xac-thuc`: Đăng ký tổ chức/chủ tòa nhà và xác minh OTP 6 số (mở ở `development`/`test`; tự động khóa `403` trên `production` khi đã có cơ sở, trừ khi đặt `ALLOW_PUBLIC_REGISTRATION=true`).
- `/truy-cap`, `/tai-khoan`, `/dang-xuat`: Điều hướng theo phiên/role, quản lý tài khoản chung (`/tai-khoan?portal=admin` tự chuyển về `/admin/account`).

### 2. Cổng Quản trị (`/admin` — Admin & Manager theo quyền)
Tất cả trang vận hành chạy 100% dữ liệu thật từ MySQL (duy nhất `/admin/compliance` hiện là trang giữ chỗ):
- **Phòng & cư dân:** `/admin/rooms` (sơ đồ phòng theo tầng, trạng thái `unconfigured`/`vacant`/`reserved`/`occupied`/`expiring`/`maintenance`, đặt cọc kèm dịch vụ & chứng từ), `/admin/residents` (hồ sơ cư dân, mã hóa CCCD AES-256-GCM), `/admin/reservations` (quản lý cọc giữ chỗ, chuyển hợp đồng, hủy có/không hoàn cọc), `/admin/contracts` (vòng đời hợp đồng, duyệt kích hoạt, gia hạn, thành viên ở cùng & người trả tiền chính, nhắc hết hạn 30/15 ngày, quyết toán `paid_invoice` nhanh & `manual`, in hợp đồng).
- **Điện nước & tài chính:** `/admin/meter-readings` (nhập chỉ số kèm ảnh đồng hồ, kiểm tra chênh lệch, chốt kỳ/trả phòng), `/admin/invoices` (preflight, phát hành lô, PDF, thu tiền, biểu đồ đối soát Cột/Đường/Tròn, dòng tổng cộng cho Admin, tab Lịch sử Webhook ApiPay), `/admin/debts` (công nợ, quá hạn, nhắc nợ in-app/email, xử lý tiền thừa), `/admin/cash-ledger` (sổ quỹ append-only + bút toán bù trừ, chỉ Admin).
- **Vận hành & cư dân:** `/admin/tickets` (sự cố Kanban, phân công, nhật ký xử lý, chi phí sổ quỹ/phụ thu), `/admin/notices` (bảng tin, hẹn lịch phát hành, thu hồi tự động, phiên bản & tỷ lệ đọc).
- **Hệ thống & báo cáo:** `/admin/reports` (báo cáo tháng/lấp đầy/dòng tiền/tiêu thụ, xuất CSV/in PDF, chỉ Admin), `/admin/accounts` (Nhân sự — phân quyền `admin`/`manager`), `/admin/settings` (cấu hình cơ sở, quản lý tầng kèm sinh/giảm phòng `unconfigured` theo `roomCount`, biểu giá bậc thang & dịch vụ), `/admin/account` (hồ sơ cá nhân & đổi mật khẩu trong `AdminLayout`), `/admin/compliance` (*chưa triển khai — giữ chỗ cho xuất cư trú & tra cứu audit*).
- **Tiện ích realtime trên Admin:** Chuông thông báo realtime SSE trên thanh tiêu đề (thanh toán ngân hàng ApiPay & sự cố mới từ cư dân) và nút Chat phòng nổi dùng shadcn `Bubble` (hỗ trợ dán ảnh clipboard, gửi ảnh/video, lightbox).

### 3. Cổng Cư dân (`/resident` — Responsive Mobile 4 tab + Desktop)
- `/resident`: Trang chủ (căn hộ, hợp đồng & in/lưu PDF, công nợ hiện tại, hóa đơn cần thanh toán kèm ảnh công tơ + tải PDF + thanh toán **VietQR ApiPay** tự động gạch nợ hoặc báo **Tiền mặt**, biểu đồ điện/nước 6 kỳ, lịch sử thanh toán).
- `/resident/notices`: Bảng tin tòa nhà (tìm kiếm, lọc, đánh dấu đã đọc, xem lưới ảnh & tệp đính kèm).
- `/resident/tickets`: Báo cáo sự cố (tạo yêu cầu kèm tối đa 5 ảnh + 1 video ≤ 15 MB, theo dõi tiến độ, nghiệm thu 1–5 sao hoặc yêu cầu làm lại).
- `/resident/account`: Hồ sơ cá nhân, thông tin cư trú, đổi ảnh đại diện, đổi mật khẩu, đăng xuất.
- **Chat phòng:** Mở từ icon trên thanh tiêu đề, chỉ hiển thị lịch sử tin nhắn từ ngày bắt đầu hợp đồng (`startsOn`) trở đi.

## Cấu hình biến môi trường chính (`.env`)

Tham khảo mẫu tại [.env.example](.env.example):

- **Database & Bảo mật:** `DATABASE_URL` (`mysql://...`), `APP_SECRET` (giữ ổn định vì dùng mã hóa CCCD & ký URL local), `WEB_ORIGIN`, `PORT` (mặc định `3001`), `ALLOW_PUBLIC_REGISTRATION` (`false` mặc định ở production).
- **Email (`MAIL_TRANSPORT`):**
  - `local`: chế độ phát triển, hiển thị OTP trên trình duyệt (không gửi SMTP).
  - `smtp`: gửi email thật qua `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` (dùng cho OTP đăng ký và `OutboxWorker`: hóa đơn, nhắc nợ, nhắc hết hạn hợp đồng, thông báo, sự cố). Production bắt buộc `MAIL_TRANSPORT=smtp` và `WEB_ORIGIN` HTTPS.
- **Lưu trữ tệp (`R2_*`):** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `R2_PRESIGNED_TTL_SECONDS`. Khi chạy dev không điền R2 sẽ tự lưu cục bộ tại `HKDN_LOCAL_STORAGE_DIR` (mặc định `.local/uploads`).
- **Thanh toán ngân hàng ApiPay (`APIPAY_*`):** `APIPAY_BASE_URL` (mặc định `https://app.apipay.vn`), `APIPAY_ACCESS_KEY`, `APIPAY_SECRET_KEY`, `APIPAY_BANK_PUBLIC_ID`, `APIPAY_WEBHOOK_SECRET`.
  - Endpoint nhận webhook: `POST /api/v1/webhooks/apipay` (xác thực chữ ký HMAC-SHA256 `ApiPay-Signature`). Khi test local cần mở HTTPS tunnel tới cổng `3001` (ví dụ `cloudflared tunnel --url http://localhost:3001`).

## Phân quyền tóm tắt

Hệ thống áp dụng 3 vai trò sản phẩm theo [docs/ROLES.md](docs/ROLES.md): `admin` (trong DB MySQL còn ánh xạ tương đương `landlord`), `manager` và `resident`. Quyền được kiểm tra tại backend theo membership hoạt động trong transaction (`SELECT ... FOR UPDATE`); đình chỉ/thu hồi quyền hoặc đổi mật khẩu sẽ thu hồi phiên liên quan.

## Cấu trúc mã nguồn & kiểm tra

- **Schema & Migrations hiện hành:** [database/schema.prisma](database/schema.prisma) (29 models) và 18 migration trong `database/migrations/` (MySQL).
- **Backend hiện hành:** `apps/api/src/portal/` (core auth, rooms, residents, reservations, contracts, staff) + 12 module trong `apps/api/src/modules/` (`pricing`, `utilities`, `billing`, `payments`, `debts`, `cash-ledger`, `tickets`, `communications`, `notifications`, `reports`, `settings`, `outbox`, `files`) và `apps/api/src/infrastructure/storage/r2-storage.ts`.
- **Frontend hiện hành:** `apps/web/src/components/ui/` (33+ primitives shadcn), `apps/web/src/features/admin/` (trang & API client quản trị) và `apps/web/src/ported/` (routing, auth, rooms/residents, cổng cư dân & `RoomChatWidget`).
- **Tài liệu thiết kế cũ:** `database/internal/` lưu bản thiết kế PostgreSQL ban đầu chỉ để tham khảo; **không dùng để tạo database MySQL**. Xem bản đồ tài liệu tại [docs/DOCUMENT_MAP.md](docs/DOCUMENT_MAP.md) và lịch sử bàn giao chi tiết tại [docs/HANDOFF.md](docs/HANDOFF.md).

```powershell
npm run db:validate
npm run check
npm run lint
npm test
npm run typecheck
npm run build
npm run test:mysql
```

`test:mysql` tạo database tạm ngẫu nhiên `hkdn_check_...`, chạy kiểm thử tích hợp rồi tự xóa, không ảnh hưởng `hkdn_db`.

Nếu chạy bằng Docker Compose ([compose.yaml](compose.yaml)), cấu hình `DATABASE_URL_DOCKER` (ví dụ qua `host.docker.internal`), các biến `SMTP_*`, `R2_*`, `APIPAY_*` và chạy migration MySQL trước khi bật container (`web` map `127.0.0.1:8180:8080`).
