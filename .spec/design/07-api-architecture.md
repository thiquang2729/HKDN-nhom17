# API Architecture — HKDN (Thực tế triển khai)

**Updated:** 2026-12-10. **Runtime:** Express 5 (`apps/api/src/portal/app.ts` + 12+ modules trong `apps/api/src/modules/*`), HTTP `/api/v1` + SSE. **Spec nền:** [openapi.yaml](../api/openapi.yaml) *(đang cần bổ sung các endpoint mới phát sinh trên runtime)*.

## 1. Giao thức, Xác thực & Cô lập

- REST `/api/v1`, JSON camelCase, UUID, tiền VND nguyên, timestamp UTC, business date theo múi giờ cơ sở (`Asia/Ho_Chi_Minh`).
- **Session & CSRF:** Cookie `httpOnly` `hkdn_access` (15 phút, `path: /api/v1`) và `hkdn_refresh` (30 ngày, `path: /api/v1/auth`, xoay vòng atomic qua `POST /api/v1/auth/tokens`). Mọi mutation `/api` kiểm tra header `Origin` khớp `allowedOrigins`, ngoại trừ `POST /api/v1/webhooks/apipay` (mount trước `express.json()` và xác thực HMAC-SHA256 `ApiPay-Signature`).
- **Tenant context & Lock:** Các endpoint nghiệp vụ nhận `X-Tenant-Id` (UUID; riêng 2 luồng SSE cho phép fallback query `?tenantId=`). Mọi thao tác ghi qua `mutate()` đều khóa `SELECT id FROM Organization WHERE id=? FOR UPDATE` và kiểm tra lại `membership` trong DB transaction.
- **Role:** Chuẩn hóa 3 role sản phẩm `admin` (ánh xạ `landlord`), `manager`, `resident` theo [ROLES.md](../../docs/ROLES.md).

## 2. Nhóm Endpoint chính đang chạy

- **Health:** `GET /health/live`, `GET /health/ready`
- **Auth & Profile:** `POST /auth/registrations` *(khóa `403` trên production khi đã có cơ sở trừ khi `ALLOW_PUBLIC_REGISTRATION=true`)*, `GET /auth/verification-delivery`, `POST /auth/contact-verification-challenges`, `POST /auth/contact-verifications`, `POST /auth/sessions`, `POST /auth/tokens`, `DELETE /auth/sessions`, `GET /me`, `GET/PATCH /me/profile`, `POST /me/password`
- **Nhân sự & Cơ sở/Tầng:** `/me/tenant-memberships/*`, `GET/PATCH /me/property-settings`, `GET/POST /me/floors` & `PATCH/DELETE /me/floors/:id` *(hỗ trợ `roomCount` sinh/giảm phòng `unconfigured`)*
- **Phòng, Cư dân, Giữ chỗ & Hợp đồng:** `/me/rooms*`, `/me/residents*`, `GET /me/residents/dashboard`, `/me/reservations*`, `/me/contracts*` (`POST /:id/activate`, `PATCH /:id/renew`, `GET /:id/settlement-preview`, `POST /:id/settlement`, `/participants*`, `POST /expiry-reminders`)
- **Tệp (`files`):** `POST /me/files/upload` (multipart ≤ 15 MB, magic bytes, SHA-256 → Cloudflare R2 / local dev), `GET /me/files/:id/url` (Presigned GET URL sau kiểm tra quyền), `GET /me/files/local-content` (dev signed HMAC)
- **Biểu giá, Chỉ số & Hóa đơn:** `/me/pricing/{tariffs,services}*`, `GET/PUT /me/contracts/:contractId/services`, `/me/billing-periods*` (`POST /:id/close`), `/me/meter-readings*`, `GET /me/resident/meter-readings`, `/me/invoices*` (`preflight`, `summary`, `batch`, `:id/void`, `:id/pdf`), `GET /me/resident/invoices`
- **Thanh toán (ApiPay VietQR & Thủ công), Công nợ, Sổ quỹ & Báo cáo:**
  - ApiPay: `GET /me/resident/apipay-status`, `GET/POST /me/resident/invoices/:id/apipay-payment`, `POST /api/v1/webhooks/apipay` (webhook công khai ký HMAC-SHA256), `GET /me/apipay-webhooks` (admin-only).
  - Thủ công & Công nợ: `POST /me/invoices/:id/payments`, `PATCH /me/payments/:id/resolve-excess`, `POST /me/resident/invoices/:id/payment-requests` (chỉ `cash`), `/me/debts*`, `GET /me/resident/debts`, `GET /me/payment-exceptions`.
  - Sổ quỹ & Báo cáo (admin-only): `GET/POST /me/cash-ledger`, `POST /me/cash-ledger/:id/adjust` (`PUT/PATCH/DELETE` trả `405`), `GET /me/reports/{monthly,occupancy,export}`.
- **Sự cố, Bảng tin, Chat phòng, Realtime & Outbox:**
  - Tickets: `GET /me/ticket-assignees`, `/me/tickets*` (`work-logs`, `costs`), `/me/resident/tickets*` (`:id/acceptance`).
  - Notices & Outbox: `/me/notices*` (`publish`, `withdraw`), `/me/resident/notices*` (`:id/read`), `GET /me/jobs`, `POST /me/jobs/{process,:id/retry}`.
  - Room Chat (prefix `/mc/chat/`): `GET /mc/chat/rooms`, `GET /mc/chat/rooms/:roomId/{unread,messages,events}`, `POST /mc/chat/rooms/:roomId/messages`.
  - Admin Notifications SSE: `GET /me/admin/notifications`, `GET /me/admin/notifications/stream`.

## 3. Đồng thời, Idempotency & Rate Limit

- **Bắt buộc `If-Match` (thiếu/sai → `412`):** thu tiền hóa đơn (`expectedVersion` + `If-Match`), hủy hóa đơn, sửa/xóa biểu giá & dịch vụ, sửa/xóa/phát hành/thu hồi bảng tin.
- **Hỗ trợ `If-Match` / `expectedVersion`:** sự cố sửa chữa (`PATCH`, `work-logs`, `costs`, `acceptance`) và tùy chọn trên sửa chỉ số (`PATCH /me/meter-readings/:id`).
- **Idempotency:** thu tiền (`idempotencyKey` + `externalReference`), webhook ApiPay (`BankWebhookEvent(provider, transactionId)` + `Payment.idempotencyKey = 'apipay:<txId>'`), bút toán sổ quỹ cọc/thanh toán.
- **Rate Limit:** `/api/v1/webhooks/apipay` (`120 req/phút`), `/api/v1/auth` (`30 req/phút`), `POST /api/v1/auth/sessions` (`30 lần thất bại/15 phút`).
