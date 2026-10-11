## FR.01.1.2: Chốt chỉ số điện tức thời theo yêu cầu khi trả phòng

## Requirement

**ID:** FR.01.1.2  
**Title:** Chốt và đóng băng chỉ số điện tức thời theo yêu cầu (On-demand Meter Freeze)  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall allow an authorized manager to request an immediate electricity reading for a selected room outside the regular closing time to support a mid-cycle move-out settlement.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.01.1 | Ban quản lý cần tự động kiểm soát và đóng băng chỉ số điện chính xác tại thời điểm chốt phòng |
| Customer Problem | CP.01 | Thất thoát tiền điện và tranh chấp số điện khi người thuê trả phòng giữa chu kỳ |

## Acceptance Criteria

- [ ] Cho phép kích hoạt nút "Chốt chỉ số trả phòng" trên giao diện quyết toán thanh lý hợp đồng của phòng tương ứng.
- [ ] Hệ thống gửi yêu cầu qua cấu hình tích hợp công tơ của phòng và nhận phản hồi trong vòng < 10 giây.
- [ ] Chỉ số kWh nhận được được gắn nhãn "Chốt số thanh lý", đóng băng và tự động đưa vào công thức tính toán tiền điện lẻ kỳ của hợp đồng.
- [ ] Trường hợp công tơ ngoại tuyến tại thời điểm trả phòng, hệ thống điều hướng quản lý sang giao diện nhập tay kèm ảnh chụp đối soát (theo FR.01.3.1).

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
