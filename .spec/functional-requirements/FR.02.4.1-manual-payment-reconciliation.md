# FR.02.4.1: Thanh toán và gạch nợ thủ công

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ thanh toán và gạch nợ thủ công trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.02.4; Customer Problem: CP.02.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager ghi thực thu tiền mặt/chuyển khoản trực tiếp với số tiền, thời gian, ghi chú và ảnh chứng từ; không có kênh bank_webhook.
- [ ] Ghi payment độc lập và phân bổ trong cùng giao dịch. Thiếu tiền giữ nợ, đủ tiền đánh dấu đã thanh toán.
- [ ] Tiền thừa là ngoại lệ chờ admin xử lý, không tự chuyển thành cọc/credit. Giữ liên kết chứng từ và quyết định có audit.
- [ ] Khóa hóa đơn, kiểm tra If-Match/version; request trùng trả lại kết quả cũ, cùng key nhưng khác nội dung bị từ chối.
- [ ] Ghi sổ thu đúng một lần. Resident không được tự xác nhận đã trả tiền hoặc sửa dữ liệu tài chính.

- [ ] Admin chỉ giải quyết ngoại lệ bằng note/actor/time và audit, không sửa payment_id hoặc số tiền excess của receipt gốc.

Chi tiết: [cross-layer contract](../design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
