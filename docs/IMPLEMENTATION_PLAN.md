# Kế hoạch triển khai & trạng thái thực tế

**Cập nhật:** 2026-12-10. **Phân công hai người:** xem [TWO_DEVELOPER_PLAN.md](TWO_DEVELOPER_PLAN.md) và chi tiết theo từng đợt commit tại [HANDOFF.md](HANDOFF.md).

## 1. Khung dự án, stack & cơ sở dữ liệu

**Quyết định thực tế:** triển khai bằng **npm workspaces + React 19 / Vite 8 / Tailwind CSS 4 / shadcn + Express 5 TypeScript + MySQL / Prisma 6 (`database/schema.prisma`, 29 models, 18 migrations)** thay cho đề xuất Next.js/NestJS/PostgreSQL ban đầu. Xem [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md).

- [x] Khởi tạo npm workspace (`apps/api`, `apps/web`, `packages/contracts`, `packages/api-client`), Express 5 API (`/api/v1`), React/Vite SPA, cấu hình lint/typecheck/test/build và health endpoints (`/health/live`, `/health/ready`).
- [x] Khởi tạo schema & 18 migrations MySQL (`database/schema.prisma`, `database/migrations/`, `database/checks.sql`), khóa đồng thời `SELECT ... FOR UPDATE` trong `mutate()` và kiểm thử tích hợp MySQL (`npm run test:mysql`).
- [ ] Đồng bộ đầy đủ `.spec/api/openapi.yaml` với toàn bộ endpoint mới phát sinh trên runtime (files, settlement, participants, reservations, ApiPay webhook, room chat, SSE notifications).

## 2. Identity, phiên làm việc và phân quyền

- [x] Đăng nhập (`login-02`), đăng ký/xác minh OTP 6 số (tự khóa ở production khi đã có cơ sở), mật khẩu `scrypt` ≥ 12 ký tự, cookie `httpOnly` + xoay vòng refresh token 30 ngày + tự làm mới phiên 15 phút đa tab (`fetchWithSessionRefresh` trên cả Admin và Resident), logout thu hồi phiên, rate limits & CSRF Origin check.
- [x] Ba vai trò sản phẩm `admin` (`landlord`), `manager`, `resident`; quản trị nhân sự (`/admin/accounts`); chặn `manager` nâng quyền, sửa/kích hoạt hợp đồng và xem báo cáo/sổ quỹ/webhook ở backend.
- [x] Trang hồ sơ cá nhân tích hợp trong từng cổng (`/admin/account`, `/resident/account`, `/tai-khoan`) cho đổi avatar R2, họ tên và mật khẩu.
- [ ] Luồng đổi Email / Số điện thoại có xác minh OTP riêng trong hồ sơ cá nhân cư dân (`FR.09.1.2`).

## 3. Cơ sở, tầng, phòng và cư dân

- [x] Cấu hình cơ sở (lịch chốt, hạn đóng, timezone), quản lý tầng kèm `roomCount` sinh/giảm phòng `unconfigured`, sơ đồ phòng 6 trạng thái (`unconfigured`, `vacant`, `reserved`, `occupied`, `expiring`, `maintenance`).
- [x] Hồ sơ cư dân, mã hóa CCCD AES-256-GCM + HMAC chống trùng, lưu trữ mềm khi hết hợp đồng.
- [x] Lưu trữ tệp tập trung **Cloudflare R2** (`FileObject`, magic bytes, SHA-256, deferred upload, Presigned GET URL theo quyền) + `LocalObjectStorageAdapter` fallback ở dev.

## 4. Đặt cọc giữ chỗ, hợp đồng và quyết toán

- [x] Quản lý đặt cọc giữ phòng (`/admin/reservations`), đính kèm chứng từ & dịch vụ, chuyển đổi thành hợp đồng (yêu cầu có tài khoản cư dân active khớp SĐT), hủy có hoàn cọc hoặc hủy không hoàn cọc.
- [x] Vòng đời hợp đồng: `manager` tạo mới ở `pending_activation`, chỉ `admin` kích hoạt (`/activate`), gia hạn (`/renew`), quản lý thành viên ở cùng & người trả tiền chính (`ContractParticipant`), nhắc hết hạn 30/15 ngày (`POST /me/contracts/expiry-reminders`), in/xem trước hợp đồng (`RoomRentalContractPreview`).
- [x] Quyết toán trả phòng 2 chế độ: quyết toán nhanh theo hóa đơn đã thanh toán (`paid_invoice` kèm `previewKey` SHA-256) và quyết toán thủ công (`manual` với chỉ số `move_out` kèm ảnh, công nợ = 0, phụ thu đã lập hóa đơn, hoàn/cấn trừ cọc).

## 5. Đơn giá, chỉ số, hóa đơn và thanh toán (ApiPay VietQR & thủ công)

- [x] Biểu giá điện/nước cố định hoặc bậc thang lũy tiến (≥ 2 bậc) theo thời hiệu và dịch vụ (`per_room`, `per_person`, `per_vehicle`, `fixed`), khóa sửa sau khi đã dùng lập hóa đơn, `ContractService`.
- [x] Nhập chỉ số điện/nước thủ công kèm ảnh, kiểm tra chỉ số lùi, ước tính tiền, khóa khi phát hành; preflight, phát hành lô có prorate tiền thuê/bậc thang/dịch vụ, hóa đơn PDF, hủy hóa đơn (`void`), đóng kỳ (`closed`), biểu đồ đối soát Cột/Đường/Tròn & dòng tổng bảng (Admin).
- [x] **Tích hợp ApiPay VietQR & Webhook tự động gạch nợ** (`POST /me/resident/invoices/:id/apipay-payment`, `POST /api/v1/webhooks/apipay` HMAC-SHA256, `BankWebhookEvent`, tab Lịch sử Webhook cho Admin) song song với thu `cash`/`bank_manual` kèm chứng từ, `If-Match` + `idempotencyKey`, xử lý tiền thừa.
- [x] Công nợ quá hạn & nhắc nợ (in-app + email), sổ quỹ append-only kèm bút toán bù trừ, báo cáo quản trị tháng (tách riêng tiền cọc, xuất CSV chống Formula Injection & in PDF — chỉ Admin).

## 6. Vận hành cư dân, Chat & Realtime

- [x] Sự cố sửa chữa (Admin Kanban & Resident `/resident/tickets`): tạo mới kèm tối đa 5 ảnh + 1 video ≤ 15 MB, phân công nhân sự active/thợ ngoài, nhật ký xử lý, nghiệm thu 1–5 sao hoặc yêu cầu làm lại, kết chuyển chi phí sổ quỹ/phụ thu.
- [x] Bảng tin tòa nhà (Admin `/admin/notices` & Resident `/resident/notices`): hẹn lịch phát hành, đóng băng danh sách người nhận, phiên bản chỉnh sửa, tự thu hồi quá hạn qua `OutboxWorker`, tỷ lệ đọc.
- [x] **Chat 2 chiều theo phòng** (`RoomChatWidget` dùng shadcn `Bubble`, SSE theo phòng, ảnh/video/clipboard/lightbox, lọc lịch sử cư dân theo `contract.startsOn`) và **Thông báo realtime Admin/Manager** (`AdminNotificationsBell` SSE + toast).
- [x] **OutboxWorker in-process + SMTP Nodemailer** gửi email cho hóa đơn, nhắc hết hạn hợp đồng, nhắc nợ, thông báo và cập nhật sự cố.
- [ ] **Xuất cư trú `.xlsx` & tra cứu Audit (`/admin/compliance`, `FR.08.1.1`)**: màn hình hiện là placeholder và job `residency_export` chưa xuất tệp thực.

## 7. Nghiệm thu và triển khai

- [x] Unit & route tests backend (`vitest`), kiểm tra tích hợp MySQL (`test:mysql`), `typecheck`, `eslint`, `vite build`, Docker Compose (`compose.yaml` + `infra/nginx/default.conf` cấu hình upload lớn & SSE).
- [ ] Hoàn thiện các mục còn mở (`FR.08.1.1`, OTP đổi liên hệ `FR.09.1.2`, kiểm tra độ dài video MP4 server-side trên R2), kiểm thử tải batch `NFR.04`, E2E trình duyệt 3 role và quy trình backup/restore production.

Tài sản/bàn giao, IoT và kiểm soát ra vào vẫn để sau; không xây nhắc lịch bảo trì.
