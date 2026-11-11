# FR.01.3.1: Nhập chỉ số điện nước thủ công

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ nhập chỉ số điện nước thủ công trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.01.3; Customer Problem: CP.01.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager nhập theo phòng, utility điện/nước, kỳ hoặc trả phòng; đây là luồng chính, không cần đăng ký công tơ IoT.
- [ ] Mỗi chỉ số bắt buộc ảnh đồng hồ đã tải lên hợp lệ, thời gian, người nhập, chỉ số trước và chỉ số hiện tại.
- [ ] Không chấp nhận tiêu thụ âm; nếu có chỉ số trước được liên kết phải khớp phòng/utility/giá trị và thứ tự thời gian.
- [ ] Chỉ số đã dùng trong hóa đơn/quyết toán là bất biến. Việc sửa trước khi dùng phải ghi audit.
- [ ] Resident xem chỉ số/ảnh trên hóa đơn của mình, không nhập/sửa chỉ số.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
