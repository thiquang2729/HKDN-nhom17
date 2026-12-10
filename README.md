# 🏢 HKDN

> Hệ thống quản lý nhà trọ & tòa nhà căn hộ dịch vụ — Kết nối vận hành quản trị, tài chính minh bạch và trải nghiệm cư dân thời gian thực

[![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=white)](https://react.dev/) [![Express](https://img.shields.io/badge/Express-5.1-000000?logo=express&logoColor=white)](https://expressjs.com/) [![MySQL](https://img.shields.io/badge/MySQL-8.x-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/) [![Prisma](https://img.shields.io/badge/Prisma-6.19-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/) [![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

---

## 📱 Giới Thiệu

**HKDN** là hệ thống quản lý nhà trọ / tòa nhà căn hộ nội bộ xây dựng theo kiến trúc **Modular Monolith**. Ứng dụng cung cấp hai cổng riêng biệt gồm **Cổng Quản trị (Admin / Manager)** và **Cổng Cư dân (Responsive Mobile & Desktop)**, tích hợp thanh toán ngân hàng **VietQR ApiPay tự động gạch nợ**, chat 2 chiều theo phòng qua **SSE**, lưu trữ minh chứng **Cloudflare R2**, đăng ký tạm trú **CT01** và **Nhật ký kiểm toán (Audit)** toàn hệ thống.

![HKDN Screenshot](docs/images/hkdn-preview.jpg)

## ✨ Tính Năng Chính

### 🏠 Phòng, Cọc & Hợp Đồng
- Sơ đồ phòng trực quan theo tầng với 6 trạng thái (`Chưa nhập thông tin`, `Phòng trống`, `Đã đặt cọc`, `Đang cho thuê`, `Sắp hết hạn`, `Đang bảo trì`)
- Đặt cọc giữ chỗ kèm **bắt buộc ảnh minh chứng thanh toán** và tùy chỉnh **hạn giữ chỗ** (mặc định 7 ngày, tự động nhả phòng khi hết hạn)
- Quản lý vòng đời hợp đồng: chuyển cọc thành hợp đồng, duyệt kích hoạt, thêm/gỡ người ở ghép, đổi đại diện thanh toán, gia hạn, nhắc hết hạn 30/15 ngày, quyết toán trả phòng và in hợp đồng PDF
- Quản lý hồ sơ cư dân với mã hóa CCCD chuẩn **AES-256-GCM**

### 💰 Điện Nước, Hóa Đơn & Tài Chính
- Nhập chỉ số điện/nước thủ công kèm ảnh công tơ, cảnh báo chênh lệch bất thường, hỗ trợ biểu giá bậc thang & dịch vụ cố định
- Phát hành hóa đơn theo lô (preflight kiểm tra trước), xuất PDF hóa đơn, đối soát biểu đồ Cột/Đường/Tròn
- Thanh toán **VietQR ApiPay + Webhook tự động gạch nợ** song song với thu tiền mặt / chuyển khoản thủ công
- Theo dõi công nợ, hóa đơn quá hạn, gửi nhắc nợ qua in-app/email, xử lý tiền thừa và **Sổ quỹ thu chi append-only** (kèm bút toán bù trừ)

### 🔧 Vận Hành, Cư Dân & Giao Tiếp Realtime
- **Cổng Cư dân** tối ưu cho cả điện thoại và máy tính: xem hợp đồng, hóa đơn & thanh toán VietQR, biểu đồ tiêu thụ điện/nước 6 kỳ, lịch sử thanh toán
- **Sự cố & sửa chữa:** cư dân gửi yêu cầu kèm ảnh/video, quản trị xử lý theo bảng Kanban, ghi nhật ký công việc & chi phí sửa chữa, cư dân nghiệm thu 1–5 sao
- **Thông báo & bảng tin:** tạo nháp, hẹn lịch phát hành, thu hồi tự động, theo dõi phiên bản & tỷ lệ đọc
- **Chat 2 chiều theo phòng** & **Chuông thông báo quản trị realtime** qua **Server-Sent Events (SSE)**

### 📊 Báo Cáo Quản Trị, Tạm Trú CT01 & Audit
- **Báo cáo quản trị (chỉ Admin):** 8 thẻ KPI trực quan (*Tiền lời, Tổng tiền thu, Tổng tiền chi, Công nợ chưa thu, Tỷ lệ lấp đầy, Tổng tiền hóa đơn, Tiền hóa đơn đã thu, Điện & Nước*), biểu đồ đối soát & dòng tiền, xuất **CSV / in PDF**
- **Nhật ký kiểm toán (Audit):** theo dõi toàn bộ thao tác nghiệp vụ theo thời gian, vai trò, nhóm nghiệp vụ, đánh dấu thao tác nhạy cảm, xem chi tiết đối tượng tra ngược từ DB và xuất **CSV Audit**
- **Đăng ký tạm trú:** quản lý trạng thái tạm trú cư dân, xem/in mẫu **CT01** và xuất danh sách Excel (`.xlsx`)

### 🔐 Xác Thực & Bảo Mật
- Phân quyền 3 vai trò (`Admin`, `Manager`, `Resident`) kiểm tra chặt ở backend trong transaction
- Session cookie tự gia hạn đa tab, thu hồi phiên khi đổi mật khẩu hoặc khóa tài khoản
- Đăng ký tổ chức kèm xác minh OTP 6 số, gửi email nền qua `OutboxWorker` (SMTP Nodemailer)
- Lưu trữ ảnh/PDF/video riêng tư trên **Cloudflare R2** (Presigned URL) hoặc fallback **Local Storage** ký HMAC khi chạy dev

## 🛠️ Công Nghệ Sử Dụng

**Frontend:** React 19, TypeScript 5.9, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query 5, Recharts 3, shadcn UI (`@base-ui/react`, `radix-ui`), Be Vietnam Pro  
**Backend:** Node.js (`22.12+` / `24+`), Express 5, Prisma 6, MySQL 8, Zod 4, Nodemailer, ExcelJS, AWS SDK S3 (Cloudflare R2), SSE  

## ⚡ Cài Đặt & Chạy Dự Án

### 1️⃣ Clone Repository & Cài Dependencies

```bash
git clone https://github.com/thiquang2729/HKDN-nhom17.git
cd HKDN-nhom17

# Cài đặt toàn bộ dependencies cho monorepo (api, web, packages)
npm ci
```

### 2️⃣ Cấu Hình Môi Trường (`.env`)

```bash
# Tạo file .env và sinh APP_SECRET tự động
npm run setup:local
```

Chỉnh sửa file `.env` theo mẫu [`.env.example`](.env.example).

**Biến môi trường quan trọng:**
```env
NODE_ENV=development
PORT=3001
WEB_ORIGIN=http://localhost:5173
DATABASE_URL="mysql://hkdn_user:your-password@localhost:3306/hkdn_db"
APP_SECRET=your-generated-secret

# Email: "local" hiển thị OTP trên trình duyệt; "smtp" gửi email thật
MAIL_TRANSPORT=local

# Cloudflare R2 (tùy chọn khi chạy dev — tự fallback lưu cục bộ .local/uploads)
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=hkdn-files

# ApiPay VietQR & Webhook (tùy chọn)
APIPAY_BASE_URL=https://app.apipay.vn
APIPAY_ACCESS_KEY=
APIPAY_SECRET_KEY=
APIPAY_BANK_PUBLIC_ID=
APIPAY_WEBHOOK_SECRET=
```

### 3️⃣ Khởi Tạo Database MySQL & Prisma

Đảm bảo MySQL đang chạy và đã tạo sẵn database `hkdn_db`:

```bash
# Sinh Prisma Client
npm run db:generate

# Chạy toàn bộ migrations
npm run db:migrate
```

### 4️⃣ Chạy Ứng Dụng

```bash
# Chạy đồng thời cả API (cổng 3001) và Web (cổng 5173)
npm run dev
```

- **Web (Vite):** `http://127.0.0.1:5173` (tự proxy `/api` và `/health` sang backend)
- **API (Express 5):** `http://127.0.0.1:3001/health/ready`

> **⚠️ Lưu ý quan trọng:**
> - Không chạy `npm run dev` trùng nếu hai cổng `5173` và `3001` đã có tiến trình đang chạy.
> - Khi kiểm thử Webhook ApiPay ở máy local, cần mở HTTPS tunnel tới cổng `3001` (ví dụ `cloudflared tunnel --url http://localhost:3001`) và khai báo endpoint `POST /api/v1/webhooks/apipay`.

## 📁 Cấu Trúc Dự Án

```text
HKDN/
├── apps/
│   ├── api/                           # Backend Express 5 + TypeScript
│   │   └── src/
│   │       ├── server.ts              # Entry point
│   │       ├── portal/                # Core auth, rooms, residents, reservations, contracts, staff
│   │       ├── modules/               # Các module nghiệp vụ độc lập
│   │       │   ├── billing/           # Kỳ tính tiền & phát hành hóa đơn
│   │       │   ├── cash-ledger/       # Sổ quỹ thu chi append-only
│   │       │   ├── communications/    # Thông báo & bảng tin
│   │       │   ├── compliance/        # Đăng ký tạm trú & mẫu CT01 / Excel
│   │       │   ├── debts/             # Công nợ & nhắc nợ
│   │       │   ├── files/             # Upload & Presigned URL
│   │       │   ├── notifications/     # Thông báo quản trị realtime SSE
│   │       │   ├── outbox/            # Worker gửi email & tác vụ nền
│   │       │   ├── payments/          # Thu tiền, ApiPay VietQR & Webhook
│   │       │   ├── pricing/           # Biểu giá bậc thang & dịch vụ
│   │       │   ├── reports/           # Báo cáo quản trị & Nhật ký Audit
│   │       │   ├── settings/          # Cấu hình tòa nhà & tầng/phòng
│   │       │   ├── tickets/           # Sự cố & sửa chữa
│   │       │   └── utilities/         # Chỉ số điện nước
│   │       └── infrastructure/        # Storage adapter (Cloudflare R2 / Local)
│   │
│   └── web/                           # Frontend React 19 + Vite 8 + Tailwind CSS 4
│       ├── public/                    # Favicon, app-icon, manifest.webmanifest
│       └── src/
│           ├── components/ui/         # 33+ shadcn UI primitives
│           ├── features/admin/        # Trang quản trị, biểu đồ, Audit, API clients
│           └── ported/                # Routes, Auth, Rooms, Residents & Cổng Cư dân
│
├── database/
│   ├── schema.prisma                  # Prisma schema MySQL
│   └── migrations/                    # Các bản migration SQL
├── packages/                          # Contracts & OpenAPI generated client
├── docs/                              # Tài liệu thiết kế, phân quyền, kiểm thử
├── tools/                             # Script setup local & integration test MySQL
└── compose.yaml                       # Cấu hình Docker Compose
```

## 🔧 Build Production & Kiểm Thử

### Kiểm Tra & Build

```bash
# Kiểm tra schema Prisma & TypeScript toàn dự án
npm run check

# Chạy ESLint
npm run lint

# Chạy unit tests (Vitest)
npm test

# Chạy integration tests với MySQL tạm (tự tạo & tự xóa DB tạm)
npm run test:mysql

# Build production cho cả API và Web
npm run build
```

### Chạy Với Docker Compose

```bash
# Cấu hình DATABASE_URL_DOCKER cùng các biến SMTP/R2/APIPAY trong .env
docker compose up -d --build
# Giao diện Web mặc định map tại http://127.0.0.1:8180
```

## 📖 Tài Liệu

| Tài liệu | Mô tả |
|----------|-------|
| [`docs/DESIGN.md`](docs/DESIGN.md) | Nguyên tắc thiết kế giao diện, bảng màu & component |
| [`docs/ROLES.md`](docs/ROLES.md) | Ma trận phân quyền 3 vai trò (`Admin`, `Manager`, `Resident`) |
| [`docs/PROJECT_STRUCTURE.md`](docs/PROJECT_STRUCTURE.md) | Kiến trúc thư mục và ranh giới module |
| [`docs/HANDOFF.md`](docs/HANDOFF.md) | Lịch sử bàn giao và các thay đổi nghiệp vụ |
| [`docs/VERIFICATION.md`](docs/VERIFICATION.md) | Quy trình kiểm chứng và tiêu chí nghiệm thu |
| [`.env.example`](.env.example) | Mẫu đầy đủ các biến môi trường |

## 🎯 Hướng Dẫn Sử Dụng

### Đăng Nhập / Đăng Ký
1. Mở `/dang-nhap` và nhập Email, Mật khẩu (hệ thống tự điều hướng về `/admin/rooms` hoặc `/resident` theo vai trò)
2. Nếu là chủ tòa nhà khởi tạo lần đầu ở môi trường dev, vào `/dang-ky` → xác minh OTP 6 số tại `/xac-thuc`

### Quản Lý Phòng & Đặt Cọc
1. Vào **Cấu hình cơ sở** (`/admin/settings`) để tạo tầng và sinh nhanh số phòng
2. Vào **Phòng** (`/admin/rooms`) → bấm vào phòng chưa cấu hình để nhập diện tích, sức chứa, giá thuê, tiền cọc
3. Với phòng trống, bấm **Đặt cọc** → chọn cư dân, chỉnh hạn giữ chỗ (mặc định 7 ngày), tải ảnh minh chứng thanh toán
4. Vào **Cọc & giữ chỗ** (`/admin/reservations`) để chuyển phiếu cọc thành hợp đồng chính thức

### Chốt Điện Nước & Thu Phí Hóa Đơn
1. Vào **Chỉ số điện nước** (`/admin/meter-readings`) → nhập chỉ số kèm ảnh chụp công tơ
2. Vào **Hóa đơn & thu phí** (`/admin/invoices`) → chạy preflight & phát hành hóa đơn cho kỳ
3. Cư dân mở `/resident` để xem hóa đơn, tải PDF và quét mã **VietQR ApiPay** (tự gạch nợ khi ngân hàng báo về) hoặc thanh toán trực tiếp

### Báo Cáo Quản Trị & Nhật Ký Audit
1. Đăng nhập bằng tài khoản **Admin** → vào **Báo cáo quản trị** (`/admin/reports`)
2. Tab **Tổng quan tài chính & vận hành:** xem 8 chỉ số KPI, biểu đồ thu chi & xuất CSV/PDF
3. Tab **Nhật ký kiểm toán (Audit):** lọc theo ngày, nhóm nghiệp vụ, tài khoản; bấm vào từng dòng để xem chi tiết đối tượng hoặc xuất CSV Audit

## 🚨 Xử Lý Lỗi Thường Gặp

### ❌ Không kết nối được Database MySQL

**Triệu chứng:** API báo lỗi `P1001` hoặc `/health/ready` trả lỗi  
**Giải pháp:**
- Kiểm tra dịch vụ MySQL đang chạy tại `localhost:3306` và database `hkdn_db` đã tồn tại
- Kiểm tra lại chuỗi `DATABASE_URL` trong `.env`
- Chạy lại `npm run db:generate && npm run db:migrate`

### ❌ Lỗi không nhận Webhook ApiPay ở local

**Triệu chứng:** Chuyển khoản QR xong nhưng hóa đơn không tự động đổi sang đã thanh toán  
**Giải pháp:**
- Đảm bảo đã mở HTTPS tunnel trỏ vào cổng `3001` và cấu hình đúng URL `https://<tunnel>/api/v1/webhooks/apipay` trên ApiPay Dashboard
- Kiểm tra `APIPAY_WEBHOOK_SECRET` trong `.env` khớp với khóa ký HMAC trên ApiPay

### ❌ Lỗi tải ảnh minh chứng / R2

**Triệu chứng:** Lỗi upload hoặc không xem được ảnh minh chứng  
**Giải pháp:**
- Khi chạy local mà chưa có Cloudflare R2, để trống các biến `R2_*` để hệ thống tự dùng Local Storage (`.local/uploads`)
- Đảm bảo `APP_SECRET` trong `.env` không bị đổi giữa chừng (ảnh hưởng chữ ký URL local và dữ liệu CCCD đã mã hóa)

### ❌ Lỗi Build / Typecheck

**Giải pháp:**
```bash
npm ci
npm run db:generate
npm run check
npm run build
```

## 🔌 API Chính

### Authentication
- `POST /api/v1/auth/register` — Đăng ký tổ chức mới
- `POST /api/v1/auth/login` — Đăng nhập phiên cookie
- `GET /api/v1/auth/me` — Lấy thông tin tài khoản hiện tại

### Phòng, Cọc & Hợp Đồng
- `GET /api/v1/me/rooms` — Danh sách phòng & trạng thái theo tầng
- `POST /api/v1/me/rooms/:id/reservations` — Tạo phiếu đặt cọc giữ phòng
- `POST /api/v1/me/reservations/:id/convert` — Chuyển phiếu cọc thành hợp đồng
- `GET /api/v1/me/contracts` — Danh sách hợp đồng & thành viên

### Hóa Đơn, Thanh Toán & Sổ Quỹ
- `POST /api/v1/me/invoices/issue` — Phát hành hóa đơn kỳ
- `POST /api/v1/me/payments` — Ghi nhận thanh toán hóa đơn
- `POST /api/v1/webhooks/apipay` — Webhook gạch nợ tự động từ ApiPay
- `GET /api/v1/me/cash-ledger` — Sổ quỹ thu chi

### Báo Cáo, Audit & Tạm Trú
- `GET /api/v1/me/reports/monthly` — Báo cáo quản trị tổng hợp
- `GET /api/v1/me/reports/export` — Xuất báo cáo CSV / PDF
- `GET /api/v1/me/reports/audit-logs` — Danh sách & lọc Nhật ký kiểm toán
- `GET /api/v1/me/reports/audit-logs/:id` — Chi tiết đối tượng của sự kiện Audit
- `GET /api/v1/me/compliance/registrations` — Danh sách hồ sơ tạm trú & CT01

## 📞 Liên Hệ & Hỗ Trợ

**Phản hồi & Báo lỗi:** Vui lòng liên hệ nhóm phát triển **HKDN — Nhóm 17**

---

<div align="center">

**Made with ❤️ using React, Express & MySQL**

</div>
