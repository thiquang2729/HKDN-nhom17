# FR.05.1.1: Gửi và theo dõi báo hỏng

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ gửi và theo dõi báo hỏng trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.05.1; Customer Problem: CP.05.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Resident gửi ticket của phòng đang có quan hệ hợp đồng hợp lệ; admin/manager cũng được tạo ticket vận hành.
- [ ] Có danh mục, mức độ, mô tả; tối đa 5 ảnh và 1 video không quá 30 giây, file theo quyền.
- [ ] Cấp mã ticket, thông báo tiếp nhận cho admin/manager; resident chỉ xem ticket của mình. Không yêu cầu mã tài sản hoặc role kỹ thuật viên.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
