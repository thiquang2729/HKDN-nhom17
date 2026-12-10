# FR.02.2.1: Webhook và gạch nợ tự động (ApiPay)

**Scope status:** Active — đã triển khai. **Updated:** 2026-12-10.

## Mô tả triển khai thực tế

- **Endpoint nhận Webhook:** `POST /api/v1/webhooks/apipay` (mount trước `express.json()` và CSRF Origin check trong `apps/api/src/portal/app.ts`, dùng `express.raw` tối đa 1 MB và rate limit `120 req/phút`).
- **Xác thực & Chống trùng:**
  - Xác thực chữ ký header `ApiPay-Signature` bằng HMAC-SHA256 hex trên raw body với `APIPAY_WEBHOOK_SECRET` (`timingSafeEqual`).
  - Bỏ qua giao dịch sandbox (`ignored_sandbox`) và sự kiện khác `transaction.in` (`ignored_event`).
  - Idempotency theo `(provider = 'apipay', transactionId)` trong bảng `BankWebhookEvent` và `idempotencyKey = 'apipay:<transactionId>'` trên bảng `Payment`.
- **Đối soát & Gạch nợ nguyên khối:**
  - Trích mã `HKDN[A-Z0-9]{10}` từ nội dung chuyển khoản để tìm `PaymentRequest`. Nếu không khớp → lưu `BankWebhookEvent(status = 'unmatched')`.
  - Nếu khớp → khóa `Organization FOR UPDATE`:
    - Hóa đơn đã `void`/`draft`: ghi `CashLedgerEntry` bút toán chờ hoàn tiền + lưu `BankWebhookEvent(status = 'invoice_void')`.
    - Hóa đơn hợp lệ: phân bổ tiền (`allocatePayment`), tạo `Payment` (`channel = 'bank_apipay'`, `actorName = 'Hệ thống ApiPay'`), cập nhật `Invoice` (`paidVnd`, `outstandingVnd`, `status`, `version++`), ghi `CashLedgerEntry` thu tự động, cập nhật `PaymentRequest` thành `completed` (và hết hạn các QR khác nếu đã thu đủ), ghi `AuditEvent('payments.apipay.reconciled')`, lưu `BankWebhookEvent(status = 'matched')`, và phát sự kiện realtime SSE lên Admin (`publishAdminNotification`).
- **Theo dõi quản trị:** `GET /api/v1/me/apipay-webhooks` (chỉ `admin`, hiển thị tại tab **Lịch sử Webhook ngân hàng** trong `/admin/invoices`).

- Truy vết: CN.02.2; CP.02; [NFR.02](../non-functional-requirements/NFR.02-payment-reconciliation-latency.md).
- Tham chiếu hiện hành: [phạm vi](../../docs/REQUIREMENTS.md) · [FR.02.1.2](FR.02.1.2-dynamic-vietqr-generation.md).
