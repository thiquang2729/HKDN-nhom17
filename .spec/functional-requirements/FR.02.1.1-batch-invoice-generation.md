## FR.02.1.1: Sinh hóa đơn hàng loạt qua hàng đợi

## Requirement

**ID:** FR.02.1.1  
**Title:** Sinh hóa đơn tiền thuê và dịch vụ hàng loạt qua hàng đợi (có kiểm tra dữ liệu)  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall validate the availability of required meter data and generate complete invoices for active contracts, including rent, energy, water, services, approved outstanding charges and prior debt, without blocking normal user operations.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.02.1 | Ban quản lý cần hệ thống tạo hóa đơn chứa chính xác số tiền và mã định danh |
| Customer Problem | CP.02 | Tính toán hóa đơn thủ công tốn nhiều ngày công và dễ nhầm lẫn sai sót |

## Acceptance Criteria

- [ ] **Kiểm tra dữ liệu đầu vào theo lô phân loại (Pre-flight Data Classification):**
  - Trước khi kích hoạt sinh hóa đơn cho một cơ sở, hệ thống tự động kiểm tra tính sẵn sàng của chỉ số năng lượng chốt kỳ theo FR.01.1.1 hoặc FR.01.3.1 cho từng phòng.
  - Áp dụng cơ chế **Phát hành theo lô có phân loại (Partial Batch Execution)**:
    - Cho phép quản lý bấm "Phát hành hóa đơn hàng loạt" ngay lập tức cho toàn bộ các phòng đã sẵn sàng dữ liệu chốt số.
    - Đối với các phòng chưa có chỉ số chốt kỳ (do công tơ IoT offline hoặc chưa kịp nhập số nước), hệ thống tự động tách riêng vào danh sách "Chờ bổ sung chỉ số" (Pending Meter Data) và tạm bỏ qua, không làm gián đoạn hay trì hoãn tiến trình phát hành hóa đơn của các phòng hợp lệ khác trong tòa nhà.
- [ ] **Tích hợp phụ thu tách biệt & Hoàn trả khi Hủy hóa đơn (Decoupled Surcharge Lifecycle):**
  - Tự động gom các khoản chi phí sửa chữa hoặc đền bù tài sản đang ở trạng thái "Chưa lập hóa đơn" (Unbilled) vào hóa đơn kỳ này, đồng thời chuyển trạng thái khoản phụ thu sang "Đã lập hóa đơn" (Billed).
  - **Hoàn trả khi Hủy hóa đơn (Void Invoice Rollback):** Khi một hóa đơn chưa thanh toán bị hủy do sai sót thông tin, các khoản phụ thu liên quan phải được trả lại trạng thái "Chưa lập hóa đơn" để không bị thất thoát ở các chu kỳ tiếp theo.
- [ ] **Tính toán nhất quán:**
  - Áp dụng cùng bộ quy tắc tính giá lũy tiến bậc thang với số liệu dự báo tạm tính của cư dân theo FR.04.2.1.
- [ ] Có thể sinh 1.000 hóa đơn trong vòng < 30 giây mà không làm gián đoạn các thao tác người dùng thông thường.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
