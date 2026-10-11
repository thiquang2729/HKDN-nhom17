## FR.01.1.1: Tự động chốt và đóng băng chỉ số điện IoT

## Requirement

**ID:** FR.01.1.1  
**Title:** Tự động chốt và đóng băng chỉ số điện IoT lúc 23:59  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall automatically capture and freeze the electricity-consumption reading of every eligible occupied room at the configured monthly closing time for invoice preparation.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.01.1 | Ban quản lý cần hệ thống để tự động kiểm soát và đóng băng chỉ số điện tiêu thụ lúc 23:59 |
| Customer Problem | CP.01 | Ban quản lý phải chốt chỉ số điện chính xác nếu không sẽ thất thoát doanh thu và phát sinh tranh chấp |

## Acceptance Criteria

- [ ] Hệ thống tự động kích hoạt tác vụ nền đúng 23:59 ngày chốt kỳ cấu hình của từng cơ sở.
- [ ] Chỉ số kWh cuối kỳ được ghi nhận và đóng băng, không cho phép chỉnh sửa đè tự động.
- [ ] Nếu công tơ gửi phản hồi thành công, trạng thái chốt số được đánh dấu "Thành công".
- [ ] Nếu công tơ mất kết nối tại thời điểm chốt, hệ thống ghi nhận chỉ số gần nhất hợp lệ và gắn cờ "Cảnh báo ngoại tuyến" để quản lý kiểm tra.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
