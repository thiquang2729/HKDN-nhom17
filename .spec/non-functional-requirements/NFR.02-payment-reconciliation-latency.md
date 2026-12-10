# NFR.02: Độ trễ và toàn vẹn đối soát webhook (ApiPay)

**Scope status:** Active — đã triển khai cùng [FR.02.2.1](../functional-requirements/FR.02.2.1-automated-webhook-reconciliation.md). **Cập nhật:** 2026-12-10.

- Webhook `POST /api/v1/webhooks/apipay` xử lý xác thực chữ ký HMAC-SHA256 (`ApiPay-Signature`), kiểm tra idempotency (`BankWebhookEvent`), khóa `Organization FOR UPDATE`, gạch nợ hóa đơn, ghi sổ quỹ và phát sự kiện realtime SSE lên Admin (`AdminNotificationsBell`) ngay trong cùng luồng xử lý.
- Rate limit bảo vệ endpoint: `120 req / 60 giây`, giới hạn raw payload `1 MB`.
- Phía Cư dân tự kiểm tra cập nhật trạng thái thanh toán mỗi 4 giây khi mở hộp thoại VietQR.
- Song song đó, thu tiền thủ công (`cash`/`bank_manual`) vẫn bảo đảm transaction, `If-Match`/`version` và `idempotencyKey` theo FR.02.4.1/NFR.05.

[Phạm vi hiện hành](../../docs/REQUIREMENTS.md).
