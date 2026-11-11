# FR.09.2.1: Cấu hình một cơ sở và quản lý phòng

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ cấu hình một cơ sở và quản lý phòng trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.09.3; Customer Problem: CP.09.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Có duy nhất một bản cấu hình tòa nhà/dãy trọ: tên/địa chỉ/timezone/ngày chốt và hạn thanh toán; admin cấu hình.
- [ ] Admin/manager quản lý tầng/phòng, mã duy nhất, diện tích, sức chứa, loại phòng, giá niêm yết và trạng thái vật lý.
- [ ] Không có tạo/chọn/chuyển tenant, chuỗi, subscription hoặc nhiều cơ sở; phòng không có tenant_id/facility_id trong mô hình đích.
- [ ] Không xóa dây chuyền hồ sơ/hợp đồng/tiền. Khóa/xóa phòng có dữ liệu tham chiếu phải theo ràng buộc, manager không dùng nghiệp vụ phòng để vượt cấm sửa hợp đồng.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
