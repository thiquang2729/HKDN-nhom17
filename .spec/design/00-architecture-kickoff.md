# Architecture baseline — HKDN internal v2

**Updated:** 2026-11-11. Baseline triển khai mới.

## Đầu vào đã chốt

- Một tòa nhà hoặc một dãy trọ nội bộ, nhiều tầng/phòng; không có tenant/chuỗi/subscription.
- Chỉ admin, manager, resident theo docs/ROLES.md; manager vận hành nhưng không sửa/xóa hợp đồng đã lưu, tạo ngang/cao hơn hoặc xem doanh thu/tháng.
- Điện/nước nhập tay có ảnh; hóa đơn PDF, thu tiền thủ công, công nợ; ticket và bảng tin; báo cáo/xuất cư trú admin-only.
- Tài sản/bàn giao, IoT, QR/webhook và cổng ra vào để sau. Nhắc lịch bảo trì bỏ.

## Quyết định

Giữ modular monolith TypeScript/NestJS/Next.js, PostgreSQL, Redis/worker và object storage. Tạo SQL/Prisma trên database trống và xây API/client từ OpenAPI trong gói. Kiểm thử từ actor/RLS tới HTTP/UI theo từng luồng.

Đặc tả hiện hành là requirements/roles, design, SQL/Prisma internal và openapi.yaml. Không cần lấy thêm source code hoặc schema từ nơi khác để hiểu đặc tả này.
