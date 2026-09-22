## FR.01.3.1: Nhập chỉ số điện nước thủ công dự phòng có kèm ảnh

## Requirement

**ID:** FR.01.3.1  
**Title:** Nhập chỉ số điện nước thủ công kèm ảnh chụp đối soát  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall provide an authorized manager with a fallback form for recording electricity and water readings with supporting meter images when an eligible automated reading is unavailable.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.01.3 | Quản lý cần tạo bản ghi chỉ số dự phòng kèm ảnh chụp công tơ đối soát |
| Customer Problem | CP.01 | Nguy cơ sai lệch và khiếu nại chỉ số điện nước giữa ban quản lý và cư dân |

## Acceptance Criteria

- [ ] Giao diện bảng tính hỗ trợ 2 chế độ nhập liệu linh hoạt:
  - **Chế độ đầy đủ:** Cho phép nhập cả chỉ số điện và nước đối với các phòng chưa trang bị công tơ thông minh.
  - **Chế độ nhập Nước độc lập:** Chỉ hiển thị cột nhập chỉ số nước và ảnh chụp đồng hồ nước, tự động khóa cột số điện (đã được IoT chụp tự động theo FR.01.1.1) cho các phòng sử dụng công tơ điện Wi-Fi.
- [ ] Tự động tính toán lượng điện/nước tiêu thụ so với chỉ số chốt của kỳ liền trước.
- [ ] Bắt buộc tải lên tối thiểu 01 tệp hình ảnh chụp rõ nét mặt đồng hồ tương ứng trước khi hệ thống cho phép lưu dữ liệu.
- [ ] Ảnh chụp công tơ được tự động nhúng và hiển thị trong bảng kê chi tiết hóa đơn (FR.02.1.1) gửi cho cư dân để đối chứng minh bạch.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
