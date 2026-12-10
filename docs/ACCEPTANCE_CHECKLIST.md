# Checklist nghiệm thu ứng dụng

**Cập nhật:** 2026-12-10. Trạng thái `[x]` phản ánh hạng mục đã triển khai và có kiểm thử/xác minh trên mã nguồn thực tế; `[ ]` là hạng mục chưa hoàn tất hoặc chưa chạy kiểm thử chuyên sâu.

## Phạm vi và phân quyền

- [x] Vận hành nội bộ một cơ sở, chuẩn hóa đúng ba role sản phẩm `admin` (`landlord`) / `manager` / `resident`; production tự khóa đăng ký công khai khi đã có cơ sở (`ALLOW_PUBLIC_REGISTRATION=false`).
- [x] Admin toàn quyền theo ràng buộc dữ liệu; `manager` tạo hợp đồng ở trạng thái `pending_activation`, bị chặn sửa/xóa/kích hoạt/gia hạn/quyết toán hợp đồng, chặn tạo/nâng quyền `admin`/`manager`, chặn xem sổ quỹ/báo cáo doanh thu/lịch sử webhook ngân hàng ở cả API lẫn UI.
- [x] Manager vận hành phòng/cư dân/chỉ số/hóa đơn/thu tiền thủ công/công nợ/ticket/bảng tin/chat phòng và chỉ tạo tài khoản `resident`.
- [x] Resident chỉ truy cập dữ liệu của mình: hồ sơ, hợp đồng, hóa đơn đã phát hành/PDF/ảnh công tơ, thanh toán VietQR ApiPay hoặc báo tiền mặt, ticket/nghiệm thu, bảng tin và chat phòng từ `contract.startsOn`.

## Luồng chính

- [x] Tầng (`roomCount` → `unconfigured`) → cấu hình phòng → giữ chỗ/cọc (kèm dịch vụ & chứng từ) → chuyển hợp đồng (yêu cầu tài khoản cư dân active khớp SĐT) → admin kích hoạt; quản lý thành viên & người trả tiền chính, nhắc hết hạn 30/15 ngày.
- [x] Sơ đồ phòng đủ trạng thái (`unconfigured`, `vacant`, `reserved`, `occupied`, `expiring`, `maintenance`), ẩn `inactive`.
- [x] Chỉ số kèm ảnh (R2/local) → biểu giá theo thời hiệu/bậc thang (≥ 2 bậc) → preflight → phát hành lô có prorate & PDF; phòng thiếu chỉ số không bị tính bằng 0; cư dân không tự phát hành lô.
- [x] Thanh toán **ApiPay VietQR & Webhook tự động gạch nợ** (`POST /api/v1/webhooks/apipay` xác thực HMAC-SHA256, idempotent `BankWebhookEvent` + `Payment`, xử lý cả hóa đơn `void`) song song với thu thủ công `cash`/`bank_manual` (đủ/một phần/tiền thừa, `If-Match`, `idempotencyKey`, chống trùng `externalReference`, khóa `Organization FOR UPDATE`).
- [x] Nợ cũ không tạo nghĩa vụ mới; sổ quỹ append-only có bút toán bù trừ `adjustedFromId`, tách riêng tiền cọc khỏi doanh thu vận hành trên báo cáo tháng.
- [x] Admin quyết toán hợp đồng 2 chế độ (`paid_invoice` nhanh & `manual` kèm chỉ số `move_out`, cấn trừ/hoàn cọc) không phụ thuộc tài sản, IoT hoặc vân tay.
- [x] Ticket → phân công/tiến độ/nhật ký → cư dân nghiệm thu 1–5 sao hoặc yêu cầu làm lại; chi phí kết chuyển đúng sổ quỹ (`expense`) hoặc phụ thu (`surcharge`).
- [x] Bảng tin đúng phạm vi người nhận (đóng băng `recipientSnapshotted`), hẹn lịch, revision, tự thu hồi hết hạn; Chat 2 chiều SSE theo phòng (shadcn `Bubble`); Thông báo realtime Admin SSE (`AdminNotificationsBell`).
- [ ] Xuất dữ liệu khai báo tạm trú `.xlsx` & màn hình tra cứu `AuditEvent` (`/admin/compliance`, `FR.08.1.1`).

## File, Identity và chất lượng

- [x] Mật khẩu `scrypt` ≥ 12 ký tự, cookie `httpOnly` + xoay vòng refresh token + tự gia hạn phiên 15 phút đồng bộ đa tab trên cả Admin và Resident; logout/đổi mật khẩu/đình chỉ thu hồi phiên thật; rate limit cho auth & webhook.
- [x] CCCD mã hóa AES-256-GCM + HMAC; tệp lưu trên Cloudflare R2 (fallback local dev) qua `FileObject` kiểm tra magic bytes/MIME/size/SHA-256 và cấp Presigned GET URL sau khi kiểm tra quyền đối tượng.
- [x] API, UI, PDF, email SMTP (`OutboxWorker`), SSE realtime và báo cáo CSV/PDF chạy 100% trên MySQL thật (không còn sample store).
- [ ] Luồng xác minh OTP khi cư dân đổi Email / SĐT trên hồ sơ cá nhân (`FR.09.1.2`).
- [ ] Đo thời lượng video MP4 ≤ 30 giây phía server từ file trên R2 và đồng bộ đầy đủ `.spec/api/openapi.yaml`.
- [ ] Kiểm thử E2E trình duyệt 3 role, WCAG 2.2 AA, tải batch `NFR.04` và quy trình backup/restore production.
