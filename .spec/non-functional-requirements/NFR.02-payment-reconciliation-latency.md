## NFR.02: Độ trễ xử lý gạch nợ thanh toán Webhook

## Requirement

**ID:** NFR.02  
**Title:** Độ trễ xử lý đối soát và gạch nợ thanh toán  
**Category:** Performance  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall update the invoice payment status within 30 seconds of receiving a valid payment notification, with server-side processing completed within 2 seconds under normal operating load.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Success Criteria | SC-02 | Thời gian tự động gạch nợ hóa đơn < 30 giây |
| Applies To FRs | FR.02.2.1 | Tự động xác thực và gạch nợ hóa đơn tức thì qua Webhook |

## Measurement Criteria

- **Target:** 99% giao dịch hợp lệ cập nhật trạng thái hóa đơn trong vòng 30 giây; thời gian xử lý phía máy chủ đạt p95 ≤ 2 giây.
- **Minimum Acceptable:** 95% giao dịch hợp lệ hoàn tất trong vòng 30 giây và không phát sinh gạch nợ trùng.
- **Measurement Method:** Đo từ log tiếp nhận thông báo đến log cập nhật hóa đơn và sự kiện hiển thị trạng thái; báo cáo p95/p99 theo tháng.

## Acceptance Criteria

- [ ] 99% giao dịch hợp lệ trong bộ kiểm thử cập nhật trạng thái hóa đơn trong vòng 30 giây.
- [ ] Trạng thái hóa đơn được cập nhật trên Cổng Cư dân mà không bắt buộc cư dân phải tải lại trang thủ công.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
