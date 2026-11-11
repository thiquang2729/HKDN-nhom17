# Async processing and resilience — internal v2

## Các tác vụ hiện hành

- Lập hóa đơn/PDF, gửi thông báo/bảng tin, xuất cư trú/báo cáo và nhắc hết hạn hợp đồng/công nợ.
- Outbox được ghi cùng transaction nghiệp vụ; consumer chống trùng, retry/backoff, trạng thái lỗi và khả năng xử lý lại.
- Chỉ số và thanh toán được nhập thủ công; không phụ thuộc network của công tơ/ngân hàng/cổng vân tay.

## Tiền và concurrency

Thu tiền khóa invoice, kiểm tra version trước ghi; cùng idempotency key/payload trả lại payment cũ; key khác nội dung bị từ chối. Payment/allocation/sổ quỹ ghi nguyên khối, không tự gạch nợ vì upload ảnh. Chi phí ticket ghi nguyên khối thành sổ chi hoặc phụ thu đúng hợp đồng. Không tạo job webhook/reconciliation tự động.

## Identity và worker

Không có role business worker/system/platform_admin. Worker là process kỹ thuật có DB role riêng và các command được cấp tối thiểu; job có actor/correlation/idempotency bền vững. Khi thực hiện công việc được người dùng khởi tạo phải kiểm tra lại quyền hiện hành; không giả làm admin để vượt cấm của manager. Các thao tác kỹ thuật như lưu PDF chỉ được cấp qua command hẹp, không cấp quyền sửa điều khoản hợp đồng đã lưu.

## File và audit

Upload → kiểm tra MIME/size/checksum/quét file → available → liên kết nghiệp vụ. File xuất doanh thu/cư trú admin-only ở request, job, metadata và download. Không dùng presigned URL làm nguồn phân quyền.

Trigger ghi audit thành công; denial audit của transaction bị rollback phải được API ghi sau rollback. Không ghi secret, raw CCCD, password/token hoặc body tài chính đầy đủ vào log.

## Ngoài scope

Không có MQTT ingest/freeze, VietQR/bank webhook, biometric command/revocation hoặc maintenance reminder scheduler. Simulator cũ là tài sản thử nghiệm lịch sử, không nằm trong cổng nghiệm thu hiện tại.

## Hợp đồng chi tiết đã đối chiếu

Áp dụng [08-cross-layer-contract.md](08-cross-layer-contract.md) cho Matrix/DTO, account/contact/password, private Identity pool, ETag, invoice evidence/draft visibility, ticket acceptance và phần UI ngoài scope. Các kiểm tra ở DB và trách nhiệm service được phân biệt rõ; không coi API/schema là runtime đã hoàn thành.
