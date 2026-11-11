# Software Glance — HKDN

**Cập nhật:** 2026-11-11. [Phạm vi](../docs/REQUIREMENTS.md).

- **Sản phẩm:** quản lý nội bộ một tòa nhà hoặc một dãy trọ, không SaaS.
- **admin:** toàn quyền; **manager:** vận hành theo [ROLES.md](../docs/ROLES.md), chỉ thêm/xem hợp đồng, chỉ tạo resident, không xem doanh thu/báo cáo tháng. Hai role dùng cổng quản trị ưu tiên desktop.
- **resident:** xem hóa đơn/hợp đồng, tự cập nhật hồ sơ, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin; ưu tiên mobile, chỉ truy cập dữ liệu được phép. Tổng cộng đúng ba role.
- **Đầu vào:** phòng/cư dân/hợp đồng/cọc; chỉ số thủ công và ảnh; dịch vụ/đơn giá; chứng từ thu tiền; ticket.
- **Đầu ra:** trạng thái phòng, hợp đồng PDF, hóa đơn PDF, công nợ/sổ quỹ, báo cáo một cơ sở, tiến độ ticket, bảng tin và file xuất cư trú.
- **Để sau:** tài sản/bàn giao, IoT/realtime/dự báo, QR/webhook, kiểm soát ra vào.
- **Bỏ:** nhắc lịch bảo trì. Giữ ticket sửa chữa và nhắc hợp đồng/công nợ.
- **Triển khai mới:** SQL/Prisma nằm tại database/internal, API duy nhất là .spec/api/openapi.yaml. Tạo app/database mới theo docs/IMPLEMENTATION_PLAN.md.
