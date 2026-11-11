# FR.06.1.1: Thông báo và bảng tin tòa nhà

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ thông báo và bảng tin tòa nhà trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.06.1; Customer Problem: CP.06.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager soạn, sửa, phát hành, quản lý thông báo trong cơ sở duy nhất; có tiêu đề/nội dung/mức độ và file.
- [ ] Phạm vi toàn bộ cư dân hoặc danh sách cư dân được chọn, không có target tenant/facility của chuỗi.
- [ ] Lưu người đăng/thời điểm/phiên bản. Thông báo đã phát hành được sửa có lịch sử hoặc thu hồi; xóa bản nháp khi chưa có lịch sử/liên kết cản trở.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
