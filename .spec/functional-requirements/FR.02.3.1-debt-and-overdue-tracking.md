# FR.02.3.1: Công nợ và nhắc nợ

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ công nợ và nhắc nợ trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.02.3; Customer Problem: CP.02.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager theo dõi số còn nợ và số ngày quá hạn theo hóa đơn/phòng; được gửi nhắc nợ.
- [ ] Số còn nợ bằng tổng hóa đơn hiện hành trừ các khoản phân bổ hợp lệ; không ghi đè tổng tiền để gạch nợ.
- [ ] Nợ các kỳ trước giữ tham chiếu về hóa đơn gốc; không tạo thêm nghĩa vụ trả tiền khi hiển thị ở kỳ mới.
- [ ] Resident chỉ xem công nợ của mình; manager không có báo cáo doanh thu/tài chính tháng toàn cơ sở.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
