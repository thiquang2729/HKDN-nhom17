# FR.07.1.1: Báo cáo vận hành và tài chính

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ báo cáo vận hành và tài chính trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.07.1; Customer Problem: CP.07.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Chỉ admin xem/xuất KPI lấp đầy, doanh thu/hóa đơn, tiền đã phân bổ, tiền thực thu, còn nợ, thu/chi và báo cáo tháng của cơ sở.
- [ ] Phân biệt tổng tiền hóa đơn, tiền thực thu, tiền đã phân bổ và tiền thừa chờ xử lý; cọc không phải doanh thu thuê thông thường.
- [ ] Điện/nước dựa chỉ số thủ công; lọc thời gian/phòng/tầng, không có tổng hợp chuỗi.
- [ ] Chặn manager/resident ở API, export, file và response chứa báo cáo. Manager vẫn được xem từng hóa đơn/giao dịch/công nợ để vận hành; không hứa ngăn suy luận từ các dữ liệu được cấp hợp lệ.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
