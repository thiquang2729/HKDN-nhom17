## FR.02.1.2: Tạo mã thanh toán VietQR động theo hóa đơn

## Requirement

**ID:** FR.02.1.2  
**Title:** Tạo mã thanh toán VietQR động nhúng số tiền và mã hóa đơn  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall generate a valid dynamic VietQR payment representation for each issued invoice, containing the exact payable amount and a unique invoice reference.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.02.1 | Ban quản lý cần mã VietQR động chứa số tiền và mã hóa đơn chính xác |
| Customer Problem | CP.02 | Ngăn chặn việc cư dân chuyển sai số tiền hoặc sai nội dung gây khó khăn cho đối soát |

## Acceptance Criteria

- [ ] Mã VietQR được sinh tuân thủ tiêu chuẩn Napas 247 và định dạng EMVCo.
- [ ] Nội dung chuyển khoản được cấu hình tự động theo mã định danh hóa đơn duy nhất và quy tắc của tổ chức thanh toán.
- [ ] Mã VietQR hiển thị trực tiếp trên giao diện Cổng Cư dân và nhúng trong bản in/PDF hóa đơn gửi cho khách thuê.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
