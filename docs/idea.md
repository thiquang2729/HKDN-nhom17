# HKDN — Ý tưởng và tính năng chính

**Phạm vi cập nhật 2026-11-11:** phần mềm quản lý nội bộ một tòa nhà hoặc một dãy trọ. Xem [yêu cầu chi tiết](REQUIREMENTS.md).

## Dành cho cổng quản trị (admin/manager theo quyền)

1. Quản lý một cơ sở, tầng, phòng và ma trận trạng thái phòng.
2. Quản lý hồ sơ cư dân, giấy tờ, phương tiện, cọc giữ chỗ và hợp đồng thuê.
3. Nhắc hợp đồng sắp hết hạn 30/15 ngày; quyết toán và hoàn/cấn trừ cọc khi trả phòng.
4. Nhập chỉ số điện/nước thủ công kèm ảnh, tính lượng tiêu thụ và tiền cuối kỳ/trả phòng.
5. Cấu hình đơn giá điện/nước và phí dịch vụ theo phòng, người, phương tiện.
6. Lập/phát hành hóa đơn theo lô, xem bảng kê và xuất PDF.
7. Ghi nhận tiền mặt/chuyển khoản thủ công kèm chứng từ; gạch nợ đủ/một phần, theo dõi công nợ và quá hạn.
8. Ghi sổ thu chi; báo cáo lấp đầy, tiền hóa đơn, thực thu, công nợ và tiêu thụ của cơ sở.
9. Tiếp nhận, phân công, theo dõi và nghiệm thu yêu cầu sửa chữa; ghi nhận chi phí theo ticket.
10. Đăng thông báo, phân quyền tài khoản, bảo vệ dữ liệu/file, ghi audit và xuất dữ liệu khai báo tạm trú.

## Phân quyền

Chỉ có [3 role](ROLES.md): admin toàn quyền; manager quản lý phòng, hồ sơ cư dân, chỉ số thủ công, hóa đơn, thu tiền/công nợ, ticket và bảng tin, được thêm/xem hợp đồng và tạo resident. Manager không sửa/xóa/thay đổi trạng thái hợp đồng đã tạo, không tạo admin/manager, không xem doanh thu/báo cáo tháng. Cấu hình, quyết toán/thanh lý, báo cáo tổng hợp, audit và xuất cư trú thuộc admin nếu chưa có quyền khác được cấp rõ trong ROLES.md.

## Dành cho cư dân (resident)

- Đăng nhập; xem và cập nhật hồ sơ của chính mình; xem hợp đồng và tiền cọc của mình theo quyền.
- Xem hóa đơn, chỉ số/ảnh đồng hồ, cách tính tiền, lịch sử và số tiền còn nợ; tải PDF.
- Xem tình trạng thanh toán sau khi quản lý ghi nhận thủ công. Chưa có thanh toán QR.
- Gửi báo hỏng kèm ảnh/video, theo dõi tiến độ, xác nhận hoặc yêu cầu xử lý lại và đánh giá.
- Đọc thông báo tòa nhà.

## Để sau

- Quản lý tài sản và bàn giao tài sản.
- IoT, năng lượng realtime, chốt công tơ tự động và dự báo điện.
- VietQR/webhook và gạch nợ tự động.
- Kiểm soát ra vào/vân tay và nhật ký an ninh.

## Bỏ khỏi yêu cầu

- Nhắc lịch bảo trì định kỳ; vẫn giữ báo hỏng và xử lý sửa chữa.
- Mô hình SaaS nhiều chủ nhà/chuỗi cơ sở; thay bằng một cơ sở nội bộ.
