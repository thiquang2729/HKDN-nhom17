# Business Context — HKDN nội bộ một cơ sở

**Cập nhật:** 2026-11-11. [Phạm vi hiện hành](../docs/REQUIREMENTS.md).

HKDN là phần mềm dùng nội bộ cho một tòa nhà hoặc một dãy trọ của một đơn vị vận hành. Mục tiêu là quản lý phòng, cư dân, hợp đồng, chỉ số điện nước nhập tay, hóa đơn PDF, thu tiền thủ công, công nợ, thu chi, sự cố và thông báo.

## Business Principles

- **BP-001:** ghi nhận chỉ số điện/nước thủ công kèm ảnh, tính đúng kỳ và minh bạch; phần tự chốt IoT để sau.
- **BP-002:** lập/xuất hóa đơn và ghi nhận thực thu thủ công có chứng từ, chống trùng; VietQR/webhook để sau.
- **BP-003:** bảo vệ dữ liệu nội bộ bằng vai trò và quan hệ cư dân/phòng/hợp đồng; thay mô hình SaaS nhiều chủ nhà.
- **BP-004:** kiểm soát ra vào/vân tay để sau, không phụ thuộc vào thiết bị cổng để kích hoạt hoặc thanh lý hợp đồng hiện tại.
- **BP-005:** cư dân xem bảng kê, chỉ số/ảnh đồng hồ, hợp đồng, công nợ, ticket và thông báo rõ ràng; năng lượng realtime/dự báo để sau.
- **BP-006:** vận hành các luồng hiện tại không yêu cầu thiết bị IoT/ngân hàng/vân tay; dữ liệu quan trọng có lịch sử và sao lưu.

## Stakeholders

Chỉ ba role **admin, manager, resident** theo [ROLES.md](../docs/ROLES.md). Admin toàn quyền; manager vận hành phòng/cư dân/chỉ số/hóa đơn/thu tiền/công nợ, ticket và bảng tin, chỉ thêm/xem hợp đồng và tạo resident, không xem doanh thu/báo cáo tháng. Resident cập nhật hồ sơ, xem hóa đơn/hợp đồng, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin. Chức danh kế toán/kỹ thuật không tạo thêm role; không có nhóm khách hàng SaaS hoặc platform-admin nhiều chủ nhà.

## Giới hạn

Quản lý/bàn giao tài sản để sau. Bỏ nhắc lịch bảo trì định kỳ, giữ sửa chữa theo ticket. Khởi tạo database trống theo schema trong gói; kiểm tra quyền và nghiệp vụ trước khi nghiệm thu ứng dụng.
