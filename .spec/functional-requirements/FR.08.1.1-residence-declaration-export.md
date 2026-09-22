## FR.08.1.1: Xuất dữ liệu khai báo tạm trú theo mẫu chuẩn

## Requirement

**ID:** FR.08.1.1  
**Title:** Xuất dữ liệu cư dân theo mẫu chuẩn khai báo tạm trú công an  
**Priority:** Should Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall allow an authorized manager to export the required resident data in the approved administrative format for temporary-residence reporting, subject to applicable privacy and access controls.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.08.1 | Quản lý cơ sở cần tạo tệp xuất danh sách cư dân theo định dạng chuẩn hành chính nộp cơ quan công an |
| Customer Problem | CP.08 | Rủi ro pháp lý và xử phạt hành chính do chậm trễ hoặc sai sót trong đăng ký tạm trú |
| Constraint | Security & Privacy | Tuân thủ quy định quản lý cư trú và Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân |

## Acceptance Criteria

- [ ] Cho phép lọc danh sách cư dân mới chuyển vào trong khoảng thời gian tùy chọn (ví dụ 7 ngày gần nhất, hoặc theo từng phòng/tòa nhà cụ thể).
- [ ] Xuất tệp Excel theo cấu trúc cột đúng quy chuẩn của cơ quan quản lý cư trú (Cục CSQLHC về TTXH).
- [ ] Bảo đảm bảo mật thông tin định danh cá nhân trong quá trình xuất tệp, giải mã dữ liệu CCCD an toàn và tự động ghi log thao tác xuất dữ liệu (Audit Log: ai xuất, xuất phòng nào, lúc mấy giờ).

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
