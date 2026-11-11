# FR.00.2.1: Cọc giữ chỗ

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ cọc giữ chỗ trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.00.2; Customer Problem: CP.00.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin tạo phiếu giữ chỗ với cư dân, phòng, tiền cọc, dự kiến nhận phòng và hạn ký.
- [ ] Xác nhận thu cọc thủ công kèm chứng từ; khóa phòng và từ chối giữ chỗ đồng thời/trùng phòng đã có người ở.
- [ ] Quá hạn gửi nhắc admin xác nhận hủy hoặc xử lý cọc; chuyển thành hợp đồng phải ghi nhận việc chuyển cọc đúng một lần.
- [ ] Manager chỉ được thêm hợp đồng, không được cấp thêm quyền quản trị giữ chỗ/chính sách cọc.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
