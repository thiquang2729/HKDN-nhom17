# FR.09.4.1: Sổ thu chi

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ sổ thu chi trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.09.6; Customer Problem: CP.09.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin xem sổ quỹ/tổng hợp và ghi khoản thu/chi ngoài hóa đơn có lý do, thời gian và chứng từ phù hợp.
- [ ] Thu từ payment và chi sửa chữa được ghi đúng một lần, có liên kết nguồn; không dùng sổ quỹ để sửa công nợ hóa đơn.
- [ ] Số liệu đã ghi là append-only; điều chỉnh bằng nghiệp vụ bù trừ được duyệt, không sửa/xóa lịch sử.
- [ ] Manager ghi nhận thu tiền theo hóa đơn và chi phí theo ticket nhưng không được xem sổ quỹ tổng hợp/doanh thu/báo cáo tháng.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
