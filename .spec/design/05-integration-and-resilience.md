# Async processing, Realtime & Resilience — HKDN

**Cập nhật:** 2026-12-10.

## 1. Tác vụ nền (`OutboxWorker` in-process)

- Triển khai tại `apps/api/src/modules/outbox/outbox.worker.ts`, khởi chạy trực tiếp trong `apps/api/src/portal/server.ts` (poll bảng MySQL `OutboxJob` mỗi 5 giây, batch 25 job, tối đa 3 lần thử).
- Các loại job đang xử lý gửi email qua Nodemailer (`MAIL_TRANSPORT=smtp`, hoặc bỏ qua SMTP ở `MAIL_TRANSPORT=local`):
  1. `invoice_pdf`: gửi email thông báo phát hành hóa đơn (bản PDF binary được tạo on-the-fly tại `billing.pdf.ts`).
  2. `contract_expiry_reminder`: gửi email nhắc hợp đồng sắp hết hạn 30/15 ngày.
  3. `debt_reminder`: gửi email nhắc nợ khi kênh là `email`.
  4. `notice_delivery`: gửi email bảng tin tới danh sách `NoticeRecipient` (hoãn nếu chưa tới `visibleFrom`).
  5. `ticket_notification`: gửi email cập nhật tiến độ sự cố cho cư dân.
  6. `residency_export`: hiện là stub no-op (chờ triển khai `FR.08.1.1`).
- Ngoài ra worker định kỳ chạy `sweepExpiredPublishedNotices` để tự động chuyển `Notice` quá hạn `expiresAt` sang `withdrawn` và ghi `AuditEvent('notices.auto_withdrawn')`.
- Admin có thể kích hoạt/thử lại job qua `POST /api/v1/me/jobs/process` và `POST /api/v1/me/jobs/:id/retry`.

## 2. Tiền, Webhook ApiPay & Concurrency

- Mọi thao tác ghi qua `mutate()` khóa `SELECT id FROM Organization WHERE id=? FOR UPDATE` trong MySQL transaction (`maxWait: 10s, timeout: 20s`).
- Thu tiền thủ công (`cash`/`bank_manual`) bắt buộc `If-Match` + `expectedVersion` + `idempotencyKey` (kiểm tra trùng cả `externalReference`); phân bổ vào hóa đơn và ghi sổ quỹ nguyên khối; tiền thừa (`excessVnd`) chờ `admin` xử lý.
- **Đối soát tự động ApiPay (`POST /api/v1/webhooks/apipay`):** xác thực HMAC-SHA256 header `ApiPay-Signature` trên raw body, rate limit `120 req/phút`, bỏ qua sandbox, chống trùng theo `(provider, transactionId)` trên `BankWebhookEvent` và `idempotencyKey = 'apipay:<transactionId>'` trên `Payment`, khóa `Organization FOR UPDATE`, tự động gạch nợ, ghi sổ quỹ, cập nhật `PaymentRequest` và phát thông báo realtime SSE lên Admin. Nếu tiền về sau khi hóa đơn đã `void`, vẫn ghi bút toán treo chờ hoàn tiền vào `CashLedgerEntry`.

## 3. Realtime (SSE)

- **Room Chat (`communications.routes.ts`):** `GET /api/v1/mc/chat/rooms/:roomId/events` (heartbeat 25s). Frontend chỉ mở kết nối SSE cho phòng đang xem để không chạm giới hạn 6 kết nối HTTP/1.1 của trình duyệt.
- **Admin Notifications (`admin-notifications.hub.ts` & `admin-notifications.routes.ts`):** `GET /api/v1/me/admin/notifications/stream` đẩy sự kiện `bank_payment` và `ticket_created` tới `admin`/`manager`, kèm polling fallback 30 giây.
- Các luồng lập hóa đơn, xuất PDF và thu tiền hoàn toàn độc lập, không phụ thuộc SSE/WebSocket.

## 4. Lưu trữ tệp & Audit

- Upload qua `POST /api/v1/me/files/upload` (`multer.memoryStorage()`, tối đa 15 MB) kiểm tra **magic bytes** (JPEG/PNG/WebP/PDF/MP4/WebM), MIME, dung lượng theo `purpose`, tính SHA-256, lưu lên **Cloudflare R2** (hoặc `.local/uploads` ở dev) và ghi bảng `FileObject`.
- Tải/xem tệp qua `GET /api/v1/me/files/:id/url` kiểm tra quyền đối tượng liên quan (kể cả tệp media chat phòng) trước khi cấp Presigned GET URL có hạn; từ chối truy cập được ghi `AuditEvent('files.access.denied')`.

## 5. Ngoài phạm vi hiện tại

Không có MQTT ingest/freeze công tơ IoT, thiết bị kiểm soát ra vào sinh trắc học hoặc lịch nhắc bảo trì định kỳ.
