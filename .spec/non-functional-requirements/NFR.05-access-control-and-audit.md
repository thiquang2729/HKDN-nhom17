# NFR.05: Phân quyền và nhật ký kiểm toán nội bộ

**Cập nhật:** 2026-11-11. **Priority:** Must Have. **Scope status:** Active.

[Phạm vi hiện hành](../../docs/REQUIREMENTS.md). Đây là tiêu chí yêu cầu cho ứng dụng mới. Kiểm tra SQL/Prisma không thay thế nghiệm thu HTTP/UI của ứng dụng bạn triển khai.


## Requirement

100% thao tác được bảo vệ phải kiểm tra quyền nội bộ; thao tác nhạy cảm thành công/bị từ chối cần ghi người thực hiện, phạm vi cơ sở, hành động, đối tượng và thời gian.

## Acceptance Criteria

- [ ] Chỉ ba role admin/manager/resident theo [ROLES.md](../../docs/ROLES.md); chức danh kế toán/kỹ thuật không tạo role; không tự cấp vai trò khi đăng ký.
- [ ] Admin toàn quyền chức năng trong scope, giữ các ràng buộc toàn vẹn dữ liệu và audit.
- [ ] Manager vận hành phòng/cư dân/chỉ số/hóa đơn/thu tiền/công nợ, ticket và bảng tin; chỉ thêm/xem hợp đồng, không sửa/xóa/chuyển trạng thái hợp đồng đã tạo, kể cả qua thao tác gián tiếp.
- [ ] Manager chỉ tạo resident, không được tạo/gán/nâng quyền thành admin/manager hoặc thay quyền của tài khoản cấp bằng/cao hơn.
- [ ] Báo cáo doanh thu/tổng hợp tài chính/báo cáo tháng chỉ admin; chặn manager ở API/query tổng hợp/export/file và UI.
- [ ] Resident cập nhật hồ sơ của mình, xem hóa đơn/hợp đồng, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin; không đổi role, phòng, liên kết hợp đồng hoặc dữ liệu tiền.
- [ ] Kiểm tra quyền backend và quan hệ cư dân/phòng/hợp đồng; không dựa vào việc ẩn menu.
- [ ] Audit cho truy cập giấy tờ/file, hợp đồng/cọc/quyết toán, nhập/sửa chỉ số, thay đơn giá, phát hành/hủy hóa đơn, ghi nhận tiền, thu chi và xuất cư trú.
- [ ] Người dùng nghiệp vụ không được sửa/xóa audit trực tiếp.
- [ ] Thanh toán thủ công kiểm soát ghi trùng và thao tác đồng thời; giữ lịch sử tiền/chứng từ.

Không cần platform-admin quản trị khách hàng SaaS hoặc quyền vận hành thiết bị ra vào trong bản hiện tại. Các role/permission cũ trong code cần mapping riêng khi triển khai, chưa bị sửa bởi tài liệu này.

## Thiết kế áp dụng

[ERD internal v2](../design/06-database-erd.md) · [SQL baseline](../../database/internal/migrations/0001_internal.sql) · [API v2](../api/openapi.yaml). API role/status/actor lấy từ session xác minh; không dùng X-Tenant-Id hoặc role tùy ý từ client.
