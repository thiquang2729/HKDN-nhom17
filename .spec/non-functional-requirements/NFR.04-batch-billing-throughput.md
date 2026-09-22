## NFR.04: Hiệu năng sinh hóa đơn và chốt số hàng loạt

## Requirement

**ID:** NFR.04  
**Title:** Năng lực xử lý sinh hóa đơn và chốt số hàng loạt  
**Category:** Performance / Scalability  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall complete the scheduled meter-closing operation for at least 10,000 eligible rooms within 60 seconds and generate 1,000 invoices within 30 seconds without making normal user operations unavailable.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Success Criteria | SC-01 | Tỷ lệ phòng có công tơ IoT được chốt số tự động thành công lúc 23:59 đạt 100% |
| Applies To FRs | FR.01.1.1, FR.02.1.1 | Chốt số điện IoT tự động và sinh hóa đơn hàng loạt qua Queue |

## Measurement Criteria

- **Target:** 10.000 công tơ được chốt số < 60 giây; 1.000 hóa đơn được tạo < 30 giây.
- **Minimum Acceptable:** Tác vụ chốt số không làm suy giảm thời gian phản hồi của API người dùng quá 20%.
- **Measurement Method:** Load testing với công cụ k6 / JMeter trên môi trường Staging.

## Acceptance Criteria

- [ ] Trong bài kiểm thử tải, ít nhất 10.000 phòng đủ điều kiện được chốt số trong vòng 60 giây và 1.000 hóa đơn được tạo trong vòng 30 giây.
- [ ] Các thao tác nghiệp vụ thông thường vẫn hoàn tất trong ngưỡng hiệu năng đã công bố trong suốt bài kiểm thử tải.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
