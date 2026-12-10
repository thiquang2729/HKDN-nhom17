# FR.02.1.2: VietQR động (ApiPay)

**Scope status:** Active — đã triển khai. **Updated:** 2026-12-10.

## Mô tả triển khai thực tế

- Áp dụng cho **hóa đơn hàng tháng của cư dân (`Invoice`)**, vận hành song song với luồng báo thanh toán tiền mặt (`cash`) và thu thủ công (`cash`/`bank_manual`).
- Tích hợp trực tiếp với **ApiPay** (`APIPAY_BASE_URL` mặc định `https://app.apipay.vn`, dùng `APIPAY_ACCESS_KEY`, `APIPAY_SECRET_KEY`, `APIPAY_BANK_PUBLIC_ID`).
- **Endpoints:**
  - `GET /api/v1/me/resident/apipay-status`: kiểm tra trạng thái cấu hình ApiPay.
  - `POST /api/v1/me/resident/invoices/:id/apipay-payment`: tạo yêu cầu thanh toán VietQR (giới hạn `1 .. 300.000.000` VND, TTL `30 phút`), sinh mã đối soát duy nhất dạng `HKDN[A-Z0-9]{10}`, tái sử dụng phiên `awaiting_bank` còn hạn > 60 giây nếu cùng số tiền (trừ khi `forceNew: true`), lưu vào `PaymentRequest` (`channel = 'bank_apipay'`) kèm `providerPublicId`, `paymentCode`, `payUrl`, `qrUrl`, `bankCode`, `accountNumber`, `transferContent`, `expiresAt`.
  - `GET /api/v1/me/resident/invoices/:id/apipay-payment`: tra cứu phiên QR hiện tại và trạng thái thanh toán hóa đơn (Frontend polling mỗi 4 giây khi đang mở hộp thoại QR).
- **Giao diện Cư dân (`ResidentInvoiceCard`):** hiển thị mã VietQR (`qrUrl`), thông tin ngân hàng/STK/số tiền/nội dung chuyển khoản có nút sao chép và liên kết dự phòng sang trang thanh toán ApiPay (`payUrl`).

- Truy vết: CN.02.1; CP.02.
- Tham chiếu hiện hành: [phạm vi](../../docs/REQUIREMENTS.md) · [FR.02.2.1](FR.02.2.1-automated-webhook-reconciliation.md).
