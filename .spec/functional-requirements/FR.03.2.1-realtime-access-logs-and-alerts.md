## FR.03.2.1: Giám sát nhật ký ra vào và cảnh báo an ninh cổng

## Requirement

**ID:** FR.03.2.1  
**Title:** Giám sát nhật ký mở cổng thời gian thực và cảnh báo an ninh  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall collect and display access events with the resident, room, time and result, and shall alert authorized security staff after repeated failed scans or access during a configured restricted period.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.03.2 | Bảo vệ và quản lý cần giám sát nhật ký mở cổng và nhận cảnh báo an ninh |
| Customer Problem | CP.03 | Ngăn chặn hành vi xâm nhập trái phép và kiểm soát an ninh tòa nhà |

## Acceptance Criteria

- [ ] Nhật ký mở cửa được cập nhật lên màn hình giám sát của kỹ thuật/bảo vệ với độ trễ < 2 giây.
- [ ] Khi một cổng ghi nhận 5 lần quét vân tay thất bại liên tiếp trong 2 phút, hệ thống phát âm thanh cảnh báo và gửi thông báo khẩn cấp đến bảo vệ.
- [ ] Cho phép cấu hình khung giờ giới nghiêm (ví dụ 01:00 AM - 04:00 AM) và đánh dấu màu đặc biệt cho các lượt mở cửa trong khung giờ này.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
