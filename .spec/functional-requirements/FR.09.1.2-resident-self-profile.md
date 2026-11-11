# FR.09.1.2: Resident tự cập nhật hồ sơ

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ resident tự cập nhật hồ sơ trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.09.2; Customer Problem: CP.09.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Resident xem và cập nhật họ tên, ngày sinh, giới tính, địa chỉ liên hệ và ảnh hồ sơ của mình.
- [ ] Đổi email/SĐT qua luồng xác minh liên hệ riêng; không tự đổi role/status/quyền, user/resident ID, phòng hoặc liên kết hợp đồng.
- [ ] CCCD dùng trong hồ sơ hành chính/hợp đồng do admin/manager cập nhật có kiểm soát; self-service không tự thay thông tin định danh đã dùng trên hợp đồng phát hành.
- [ ] Backend dùng danh sách trường cho phép, ghi audit; thay hồ sơ không viết lại snapshot hợp đồng/hóa đơn.

- [ ] Đổi liên hệ có challenge purpose=contact_change gắn actor; không dùng initial_verification công khai để đổi contact. Ảnh tự cập nhật phải đúng purpose/owner và available.

Chi tiết: [cross-layer contract](../design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
