# FR.09.1.1: Tài khoản, phiên và ba role

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ tài khoản, phiên và ba role trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.09.1; Customer Problem: CP.09.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Chỉ admin/manager/resident. Admin toàn quyền trong scope; manager chỉ tạo resident, không tạo/cấp/nâng quyền thành admin hoặc manager.
- [ ] Đăng nhập, xác minh liên hệ, refresh rotation, đăng xuất/revoke, chống dò tài khoản và giới hạn thử; không dùng mật khẩu/OTP mặc định.
- [ ] Nếu giữ đăng ký công khai, tài khoản tạo ở trạng thái invited với role resident, chưa có dữ liệu nghiệp vụ đến khi xác minh/gán hồ sơ hợp lệ; không có role thứ tư cho trạng thái chờ.
- [ ] Backend xác minh actor/session, đọc role/status mới từ database, không tin role/user/tenant do client khai.
- [ ] Manager không sửa/xóa/chuyển trạng thái hợp đồng đã lưu, không xem doanh thu/báo cáo tháng hoặc các file tương ứng.

- [ ] Cả ba role có /me/account và /me/password; private Identity pool không có quyền role/status/business-table DML. Logout không bắt buộc If-Match.

Chi tiết: [cross-layer contract](../design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
