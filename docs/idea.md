# HKDN — Ý tưởng và tính năng chính

**Phạm vi cập nhật 2026-12-10:** phần mềm quản lý nội bộ một tòa nhà hoặc một dãy trọ. Xem [yêu cầu chi tiết](REQUIREMENTS.md).

## Dành cho cổng quản trị (admin/manager theo quyền)

1. Quản lý thông tin cơ sở, tầng (hỗ trợ nhập `roomCount` để tự sinh/giảm phòng chưa cấu hình `unconfigured`), phòng và sơ đồ trạng thái phòng.
2. Quản lý hồ sơ cư dân (mã hóa CCCD AES-256-GCM), đặt cọc giữ chỗ kèm ảnh chứng từ & dịch vụ, hủy giữ chỗ có/không hoàn cọc và chuyển sang hợp đồng.
3. Quản lý vòng đời hợp đồng (`pending_activation` → `active` → `ended`), thành viên ở cùng & người đại diện thanh toán, gia hạn, in hợp đồng, nhắc sắp hết hạn 30/15 ngày và quyết toán trả phòng (`paid_invoice` nhanh & `manual`).
4. Nhập chỉ số điện/nước thủ công kèm ảnh đồng hồ (Cloudflare R2 / local dev), kiểm tra chênh lệch, ước tính tiền và khóa khi lập hóa đơn.
5. Cấu hình đơn giá điện/nước cố định hoặc bậc thang lũy tiến theo thời hiệu và phí dịch vụ theo phòng, người, xe hoặc cố định.
6. Preflight kiểm tra đủ dữ liệu, lập/phát hành hóa đơn theo lô (prorate theo ngày ở), xem bảng kê, xuất PDF và gửi email tự động qua `OutboxWorker`.
7. Ghi nhận tiền mặt/chuyển khoản thủ công kèm chứng từ song song với **đối soát tự động qua Webhook ngân hàng ApiPay** (xem tab Lịch sử Webhook ngân hàng cho Admin); gạch nợ đủ/một phần/xử lý tiền thừa, theo dõi công nợ quá hạn và gửi nhắc nợ.
8. Ghi sổ quỹ thu chi (append-only kèm bút toán bù trừ); báo cáo lấp đầy, hóa đơn, thực thu, công nợ, dòng tiền (tách riêng tiền cọc) và tiêu thụ điện/nước, xuất CSV/in PDF (chỉ Admin).
9. Tiếp nhận, phân công, theo dõi Kanban, nhật ký xử lý, nghiệm thu yêu cầu sửa chữa và kết chuyển chi phí sổ quỹ hoặc phụ thu kỳ sau.
10. Đăng thông báo/bảng tin (hẹn lịch, phiên bản, tự thu hồi hết hạn), **nhận thông báo realtime SSE** (chuông + toast khi có thanh toán ngân hàng hoặc sự cố mới), **chat 2 chiều theo phòng** với cư dân, phân quyền nhân sự và bảo vệ tệp tập trung. *(Màn hình xuất cư trú & tra cứu audit `/admin/compliance` hiện là trang giữ chỗ.)*

## Phân quyền

Chỉ có [3 role sản phẩm](ROLES.md): `admin` (ánh xạ `landlord` trong DB MySQL) toàn quyền; `manager` quản lý phòng, cư dân, chỉ số thủ công, hóa đơn, thu tiền thủ công/công nợ, ticket, bảng tin, chat phòng và nhận thông báo realtime, được thêm hợp đồng mới (`pending_activation`) và tạo tài khoản `resident`. Manager không sửa/kích hoạt/gia hạn/quyết toán hợp đồng đã tạo, không tạo admin/manager, không xem sổ quỹ tổng hợp, lịch sử webhook ngân hàng hay báo cáo doanh thu/tháng.

## Dành cho cư dân (resident — Mobile 4 tab + Desktop responsive)

- Đăng nhập; xem hồ sơ cư trú, cập nhật avatar/họ tên và đổi mật khẩu tại `/resident/account`.
- Xem thông tin căn hộ, hợp đồng & in/lưu PDF, công nợ hiện tại và biểu đồ điện/nước 6 kỳ tại `/resident`.
- Xem hóa đơn, chỉ số & ảnh chụp công tơ, cách tính tiền, lịch sử thanh toán và tải PDF.
- **Thanh toán hóa đơn bằng chuyển khoản VietQR (ApiPay)** tự động gạch nợ hoặc gửi yêu cầu báo trả **Tiền mặt**.
- Gửi báo hỏng kèm ảnh/video tại `/resident/tickets`, theo dõi nhật ký xử lý, nghiệm thu 1–5 sao hoặc yêu cầu làm lại.
- Đọc bảng tin tòa nhà kèm ảnh/tệp đính kèm tại `/resident/notices`.
- **Chat 2 chiều trực tiếp theo phòng** với ban quản lý (chỉ hiển thị lịch sử từ ngày bắt đầu hợp đồng).

## Để sau

- Quản lý tài sản và bàn giao tài sản check-in/check-out.
- IoT, công tơ tự động, năng lượng realtime và dự báo tiền điện.
- Kiểm soát ra vào/vân tay và nhật ký an ninh.

## Bỏ khỏi yêu cầu

- Nhắc lịch bảo trì định kỳ; vẫn giữ báo hỏng và xử lý sửa chữa.
- Mô hình SaaS nhiều chủ nhà/chuỗi cơ sở; thay bằng vận hành nội bộ một cơ sở.
