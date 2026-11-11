# NFR.01: Kiểm soát dữ liệu nội bộ một cơ sở

**Cập nhật:** 2026-11-11. **Priority:** Must Have. **Scope status:** Active.

[Phạm vi hiện hành](../../docs/REQUIREMENTS.md). Đây là tiêu chí yêu cầu cho ứng dụng mới. Kiểm tra SQL/Prisma không thay thế nghiệm thu HTTP/UI của ứng dụng bạn triển khai.


## Requirement

Mọi thao tác được bảo vệ phải được xác thực, giới hạn trong cơ sở nội bộ duy nhất và kiểm tra quyền theo vai trò/quan hệ dữ liệu.

## Acceptance Criteria

- [ ] Nhân viên thiếu quyền không đọc/sửa được tài chính, hồ sơ nhạy cảm hoặc cấu hình.
- [ ] Cư dân chỉ xem dữ liệu cá nhân, hợp đồng/phòng/hóa đơn/ticket/thông báo được phép; thay ID không truy cập được dữ liệu người khác.
- [ ] Không tin facility/tenant/role do client tự khai; API kiểm tra phạm vi phía server.
- [ ] Các nhóm chức năng được kiểm thử truy cập trái quyền theo đúng ba role [admin/manager/resident](../../docs/ROLES.md); chặn manager ở sửa/xóa hợp đồng, tạo admin/manager và báo cáo doanh thu/tháng; chặn resident ở dữ liệu người khác và trường nâng quyền. Ghi nhận sự kiện nhạy cảm.
- [ ] Runtime không sở hữu bảng/hàm/schema, không SUPERUSER/BYPASSRLS và không kế thừa role owner; kiểm tra grant trước khi chạy app.

## Phạm vi

Áp dụng phân quyền dữ liệu nội bộ cho một cơ sở. Không có tiêu chí UI chọn/chuyển tenant hoặc quản lý nhiều chủ nhà. 

## Thiết kế áp dụng

[ERD internal v2](../design/06-database-erd.md) · [SQL baseline](../../database/internal/migrations/0001_internal.sql) · [API v2](../api/openapi.yaml). API role/status/actor lấy từ session xác minh; không dùng X-Tenant-Id hoặc role tùy ý từ client.
