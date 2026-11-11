# FR.00.2.2: Hợp đồng và quyết toán trả phòng

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ hợp đồng và quyết toán trả phòng trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.00.2; Customer Problem: CP.00.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin quản lý vòng đời hợp đồng. Manager chỉ thêm/xem hợp đồng mới, gồm thành viên/dịch vụ trong cùng lệnh tạo; sau lưu không sửa/xóa, kích hoạt, gia hạn hoặc thanh lý.
- [ ] Hợp đồng có thời hạn, chu kỳ 1/3/6/12 tháng, ngày chốt, tiền thuê, cọc, thành viên và đúng một người trả tiền chính. Có PDF và snapshot thông tin khi ký.
- [ ] Kích hoạt do admin, đủ điều kiện phòng, thành viên/cọc; không trùng khoảng thuê. Nhắc hết hạn trước 30/15 ngày.
- [ ] Admin xác nhận quyết toán bằng chỉ số điện/nước cuối nhập tay kèm ảnh, công nợ và cọc; không có đối chiếu tài sản hoặc vân tay.
- [ ] Tiền điện lẻ kỳ dùng định mức bậc theo số ngày ở thực tế/tổng số ngày trong tháng; lưu cách tính, số phải thu/hoàn và chứng từ cấn trừ.
- [ ] Resident chỉ xem hợp đồng/tiền cọc của mình; cập nhật hồ sơ không viết lại điều khoản đã lưu.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
