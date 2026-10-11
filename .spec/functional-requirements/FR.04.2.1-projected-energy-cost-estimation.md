## FR.04.2.1: Dự báo tiền điện tạm tính theo bậc thang

## Requirement

**ID:** FR.04.2.1  
**Title:** Tính toán và hiển thị số tiền điện dự báo tạm tính theo bậc thang (Đồng nhất lõi tính giá)  
**Priority:** Should Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall calculate and display the projected electricity charge from the accumulated consumption and the building's tiered tariff, using the same pricing rules as the issued invoice.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.04.2 | Cư dân cần biết số tiền điện dự báo tạm tính theo đơn giá bậc thang |
| Customer Problem | CP.04 | Tránh bất ngờ và sốc hóa đơn tiền điện vào cuối tháng |

## Acceptance Criteria

- [ ] Số tiền tạm tính được cập nhật tự động hàng ngày dựa trên tổng số kWh tích lũy từ ngày đầu chu kỳ đo đếm.
- [ ] Bóc tách chi tiết số lượng kWh rơi vào từng bậc giá tương ứng để cư dân dễ theo dõi.
- [ ] **Đồng nhất thuật toán (Shared Pricing Calculation Engine):**
  - Áp dụng cùng quy tắc làm tròn, phân bổ bậc thang và thuế VAT (nếu có) với FR.02.1.1 để số liệu dự báo và hóa đơn nhất quán.
- [ ] Giao diện hiển thị rõ nhãn: "Số liệu tạm tính đến [Thời gian]" để cư dân hiểu rõ bản chất dự báo.
- [ ] Đối với các phòng chưa lắp công tơ thông minh (sử dụng nhập tay theo FR.01.3.1), giao diện hiển thị trạng thái: "Chức năng theo dõi hàng ngày chưa khả dụng cho phòng chưa có công tơ thông minh" và cung cấp chỉ số kỳ trước để cư dân đối chiếu.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
