# Software Vision — HKDN nội bộ một cơ sở

**Cập nhật:** 2026-11-11. [Phạm vi chi tiết](../docs/REQUIREMENTS.md).

## Tầm nhìn

Giúp một tòa nhà hoặc dãy trọ vận hành phòng/cư dân/hợp đồng, minh bạch điện nước và hóa đơn, ghi nhận thu tiền thủ công, theo dõi công nợ và xử lý yêu cầu cư dân.

## Luồng giá trị

1. Phòng → giữ chỗ/cọc thủ công → hợp đồng/thành viên → nhận phòng.
2. Chỉ số điện/nước nhập tay + ảnh → đơn giá/dịch vụ → hóa đơn PDF.
3. Nhân viên xác nhận thực thu + chứng từ → payment/phân bổ → công nợ/sổ quỹ.
4. Chỉ số cuối thủ công + nợ + cọc → quyết toán/thanh lý → phòng trống/bảo trì.
5. Báo hỏng → phân công/Kanban → nghiệm thu → chi phí/phụ thu.
6. Thông báo → bảng tin cư dân; dữ liệu vận hành → báo cáo một cơ sở và xuất cư trú theo quyền.

## Ranh giới

Không có SaaS nhiều chủ nhà, chuỗi cơ sở hoặc giao diện tenant switcher. Tài sản/bàn giao, IoT/năng lượng realtime, VietQR/webhook và kiểm soát ra vào để sau. Bỏ nhắc lịch bảo trì; giữ nhắc hợp đồng và công nợ.

Admin ưu tiên desktop; Resident ưu tiên mobile và vẫn có kiểm tra desktop. Đăng nhập, phân quyền, bảo vệ file/dữ liệu, audit và sao lưu vẫn cần thiết.

## Kỹ thuật và nghiệm thu

Thiết kế triển khai theo kiến trúc modular monolith, SQL/Prisma và OpenAPI trong gói; mỗi phần phải qua kiểm thử quyền và dữ liệu trước khi hoàn thành.

FR/NFR hiện hành và kế hoạch mới được dẫn từ docs/REQUIREMENTS.md. Nghiệm thu các luồng hiện tại không phụ thuộc MQTT, ngân hàng, cổng vân tay, biên bản tài sản hoặc job nhắc bảo trì.

## Phân quyền

Chỉ có [admin, manager, resident](../docs/ROLES.md). Admin toàn quyền. Manager được vận hành phòng/cư dân/chỉ số/hóa đơn/thu tiền/công nợ, ticket và bảng tin; chỉ thêm/xem hợp đồng và tạo resident. Không sửa/xóa/chuyển trạng thái hợp đồng đã tạo, không tạo/gán admin/manager và không xem báo cáo doanh thu/tháng. Resident cập nhật hồ sơ cá nhân, xem hóa đơn/hợp đồng, ticket của mình và bảng tin.

## Baseline đích đã viết lại

31 FR (20 Active/10 Deferred/1 Removed), 5 NFR (4 Active/1 Deferred); database/internal có 45 bảng không tenant và API v2 được mô tả riêng. Đây là thiết kế duy nhất cho một codebase mới.
