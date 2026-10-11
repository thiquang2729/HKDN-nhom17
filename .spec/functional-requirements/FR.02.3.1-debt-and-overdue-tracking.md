## FR.02.3.1: Giám sát công nợ và cảnh báo quá hạn thanh toán

## Requirement

**ID:** FR.02.3.1  
**Title:** Giám sát danh sách công nợ và cảnh báo nợ đọng quá hạn  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall calculate the outstanding balance for each occupied room, identify overdue invoices, and send periodic payment reminders to residents.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.02.3 | Kế toán và quản lý cần biết danh sách công nợ chi tiết và phòng quá hạn hàng ngày |
| Customer Problem | CP.02 | Chậm trễ phát hiện nợ đọng dẫn đến thất thoát tiền thuê khi khách dọn đi |

## Acceptance Criteria

- [ ] Hiển thị danh sách các phòng chưa thanh toán kèm số ngày quá hạn tính từ hạn chốt tiền của cơ sở.
- [ ] Tự động kết chuyển số dư nợ cũ vào mục nợ đọng của hóa đơn chu kỳ tiếp theo.
- [ ] Cho phép ban quản lý gửi thông báo nhắc nợ hàng loạt tới cư dân qua ứng dụng hoặc SMS/Zalo.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
