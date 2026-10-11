## FR.00.2.2: Quản lý vòng đời hợp đồng thuê và quyết toán trả phòng

## Requirement

**ID:** FR.00.2.2  
**Title:** Quản lý vòng đời hợp đồng thuê, cảnh báo hết hạn và quyết toán trả phòng  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall manage the rental-contract lifecycle, warn authorized managers 30 and 15 days before expiry, and support transparent move-out settlement including handover reconciliation, outstanding charges and deposit settlement.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.00.2 | Ban quản lý cần hệ thống theo dõi toàn diện vòng đời hợp đồng và tự động hóa quy trình quyết toán hoàn cọc khi trả phòng |
| Customer Problem | CP.00 | Ban quản lý cần kiểm soát mặt bằng phòng, đặt cọc và vòng đời hợp đồng để tránh trùng phòng và thất thoát tiền cọc |

## Acceptance Criteria

- [ ] **Khởi tạo và Biên bản bàn giao nhận phòng (Check-in Asset Handover):**
  - Cho phép tạo hợp đồng thuê: Thời hạn thuê (Ngày bắt đầu, Ngày kết thúc), chu kỳ thanh toán (1, 3, 6, 12 tháng), ngày chốt tiền cố định, giá thuê, tiền cọc bảo đảm và danh sách thành viên cùng phòng (Họ tên, CCCD 2 mặt, xe cộ).
  - Cung cấp tính năng lập **Biên bản bàn giao trang thiết bị nhận phòng**: Ghi nhận danh mục tài sản trong phòng (máy lạnh, tủ lạnh, giường, khóa cửa, thiết bị vệ sinh), số lượng, tình trạng sử dụng và đính kèm hình ảnh hiện trạng ban đầu. Biên bản được xác nhận lưu trữ điện tử làm căn cứ pháp lý duy nhất để đối soát hư hao khi trả phòng.
  - Xuất hợp đồng và biên bản bàn giao mẫu định dạng PDF để ký kết và lưu trữ điện tử.
- [ ] Khi hợp đồng chuyển sang trạng thái "Có hiệu lực" (Active), phòng trên Matrix Board tự động chuyển sang màu Đỏ ("Đang ở").
- [ ] Tác vụ nền hàng ngày tự động quét hạn hợp đồng: Khi còn 30 ngày và 15 ngày, tự động gắn nhãn "Sắp hết hạn" (Màu Cam) và gửi thông báo nhắc quản lý liên hệ gia hạn hoặc tìm khách mới.
- [ ] **Quy trình Quyết toán trả phòng & Thuật toán điện lẻ ngày:**
  - Đối chiếu danh mục trang thiết bị thực tế với Biên bản bàn giao nhận phòng ban đầu, ghi nhận hư hỏng/mất mát và chi phí đền bù (nếu có).
  - Tự động lấy chỉ số điện đóng băng tức thời tại thời điểm trả phòng (theo FR.01.1.2).
  - **Tính tiền điện lẻ ngày:** Áp dụng quy tắc phân bổ định mức bậc thang theo tỷ lệ số ngày ở thực tế trên tổng số ngày trong tháng, bảo đảm tính công bằng và nhất quán cho người thuê dọn đi giữa kỳ.
  - Tự động cấn trừ tiền cọc với công nợ hóa đơn chưa trả, tiền điện nước lẻ ngày và tiền đền bù tài sản để xác định số tiền hoàn lại.
  - Khi hoàn tất quyết toán, hợp đồng chuyển sang trạng thái "Đã thanh lý" (Terminated), quyền ra vào được thu hồi theo FR.03.1.2 và trạng thái phòng được cập nhật thành "Trống" hoặc "Bảo trì".

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
