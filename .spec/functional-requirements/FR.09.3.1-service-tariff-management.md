# FR.09.3.1: Đơn giá điện nước và dịch vụ

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ đơn giá điện nước và dịch vụ trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.09.5; Customer Problem: CP.09.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin quản trị biểu giá điện/nước cố định/bậc thang theo thời hiệu; không chồng khoảng hiệu lực hoặc bậc tính.
- [ ] Dịch vụ tính theo phòng/người/phương tiện, có giá theo thời hiệu và đăng ký trên hợp đồng.
- [ ] Manager dùng giá hiện hành để vận hành hóa đơn và thêm hợp đồng, không được đổi cấu hình giá toàn hệ thống.
- [ ] Giá đã dùng trên hóa đơn phát hành không sửa/xóa; tạo phiên bản thời hiệu mới và giữ snapshot để tái hiện số tiền.

- [ ] Không thêm tier vào plan đã dùng trên hóa đơn phát hành. Fixed có một tier [0,∞); tiered có dải không chồng/bao phủ lượng dùng, engine kiểm tra và làm tròn theo quy tắc được cấu hình.

Chi tiết: [cross-layer contract](../design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
