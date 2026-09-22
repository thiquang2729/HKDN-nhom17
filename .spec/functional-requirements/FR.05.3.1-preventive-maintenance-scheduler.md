## FR.05.3.1: Quản lý và nhắc lịch bảo trì thiết bị định kỳ

## Requirement

**ID:** FR.05.3.1  
**Title:** Quản lý vòng đời và tự động nhắc lịch bảo trì thiết bị trước 7 ngày  
**Priority:** Should Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall maintain the equipment-maintenance schedule and notify responsible users at least 7 days before a scheduled maintenance due date.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.05.3 | Ban quản lý cần tự động kiểm soát chu kỳ và nhắc lịch bảo trì thiết bị định kỳ |
| Customer Problem | CP.05 | Thiết bị dùng chung xuống cấp nhanh chóng do không được bảo dưỡng đúng hạn |

## Acceptance Criteria

- [ ] Cho phép cài đặt tần suất bảo dưỡng riêng cho từng dòng thiết bị (ví dụ 3 tháng, 6 tháng, 12 tháng).
- [ ] Tác vụ nền hàng ngày quét danh mục thiết bị và hiển thị danh sách đến hạn trên Dashboard quản trị khi đăng nhập.
- [ ] Tự động gửi email thông báo danh sách thiết bị đến hạn vệ sinh/bảo dưỡng cho quản lý cơ sở và đối tác kỹ thuật.
- [ ] Sau khi ghi nhận nghiệm thu bảo dưỡng, hệ thống tự động cộng dồn chu kỳ để sinh ra ngày hạn bảo trì tiếp theo.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
