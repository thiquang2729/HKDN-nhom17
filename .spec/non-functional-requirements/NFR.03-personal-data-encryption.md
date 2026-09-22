## NFR.03: Mã hóa và bảo vệ dữ liệu định danh cá nhân

## Requirement

**ID:** NFR.03  
**Title:** Bảo vệ và mã hóa dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP  
**Category:** Security / Regulatory Compliance  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall protect personal and biometric data during transmission and storage using approved cryptographic controls appropriate to the data sensitivity and applicable regulations.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Constraints | Security & Privacy | Tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân |
| Applies To FRs | FR.00.1.1, FR.00.2.1, FR.00.2.2, FR.02.4.1, FR.03.1.1, FR.03.1.2, FR.03.2.1, FR.05.1.1, FR.08.1.1 | Dữ liệu cư dân, CCCD, sinh trắc học, chứng từ thanh toán và tệp đính kèm |

## Measurement Criteria

- **Target:** 100% tệp lưu trữ ảnh CCCD và dữ liệu sinh trắc học được mã hóa tại storage.
- **Minimum Acceptable:** 100% luồng truyền dữ liệu nhạy cảm sử dụng kênh truyền được mã hóa và không có dữ liệu nhạy cảm được lưu ở dạng rõ.
- **Measurement Method:** Security audit, Storage bucket encryption verification.

## Acceptance Criteria

- [ ] Dữ liệu nhạy cảm được mã hóa khi lưu trữ và khi truyền tải.
- [ ] Người không có quyền không thể truy cập dữ liệu nhạy cảm bằng đường dẫn hoặc phiên đăng nhập hợp lệ của tenant khác.
- [ ] Mọi truy cập vào dữ liệu nhạy cảm đều được ghi log kiểm toán (Audit Trail) kèm danh tính người truy cập và mốc thời gian.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
