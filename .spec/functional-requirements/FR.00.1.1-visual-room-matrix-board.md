## FR.00.1.1: Sơ đồ mặt bằng phòng trực quan (Matrix Board)

## Requirement

**ID:** FR.00.1.1  
**Title:** Hiển thị và điều hướng sơ đồ mặt bằng trực quan Matrix Board  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall display a visual room matrix for each floor, update room status in near real time (Vacant, Reserved, Occupied, Maintenance, Expiring), and allow authorized users to view resident, energy and billing summary information for a selected room.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.00.1 | Quản lý cơ sở cần nắm bắt nhanh hiện trạng toàn bộ mặt bằng phòng và truy cập thông tin vận hành chỉ với một màn hình trực quan |
| Customer Problem | CP.00 | Ban quản lý cần kiểm soát mặt bằng phòng, đặt cọc và vòng đời hợp đồng để tránh trùng phòng và thất thoát tiền cọc |

## Acceptance Criteria

- [ ] Hiển thị danh sách các tầng và các phòng tương ứng theo bố cục lưới ma trận trực quan của từng cơ sở.
- [ ] Phân định rõ ràng 5 mã màu trạng thái chuẩn:
  - **Màu Xanh lá:** Phòng Trống (Available / Vacant)
  - **Màu Vàng:** Đã cọc giữ chỗ (Reserved / Deposited)
  - **Màu Đỏ:** Đang có người ở (Occupied)
  - **Màu Cam:** Sắp hết hạn hợp đồng trong vòng 30 ngày (Expiring Soon)
  - **Màu Xám:** Đang sửa chữa / Bảo trì (Under Maintenance)
- [ ] Khi rê chuột hoặc nhấp vào ô phòng, hiển thị Card tóm tắt: Tên người thuê, số điện thoại, công suất điện tức thời (W), trạng thái hóa đơn tháng này (Đã thanh toán / Còn nợ).
- [ ] Cho phép lọc phòng nhanh theo trạng thái, theo tầng hoặc theo mức công suất tiêu thụ điện bất thường.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
