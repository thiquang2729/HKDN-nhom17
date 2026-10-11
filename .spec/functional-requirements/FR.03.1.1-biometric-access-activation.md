## FR.03.1.1: Tự động kích hoạt quyền mở cổng vân tay

## Requirement

**ID:** FR.03.1.1  
**Title:** Tự động kích hoạt quyền mở cổng vân tay theo hiệu lực hợp đồng và ngày nhận phòng  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall grant access to an enrolled resident only when the rental contract is active, the required deposit condition is satisfied and the check-in date has been reached; a deposit reservation alone shall not grant access.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.03.1 | Ban quản lý cần tự động điều khiển và đồng bộ hóa quyền mở cổng vân tay theo hợp đồng |
| Customer Problem | CP.03 | Quản lý phân quyền ra vào thủ công dễ nhầm lẫn và ngăn ngừa người ngoài xâm nhập trái phép |

## Acceptance Criteria

- [ ] Hệ thống cho phép gán một hoặc nhiều mã vân tay với hồ sơ người thuê và các thành viên cùng phòng đã khai báo trong hợp đồng.
- [ ] **Điều kiện kích hoạt chặt chẽ:** Quyền mở cổng chỉ được đồng bộ xuống phần cứng khi thỏa mãn đồng thời 2 điều kiện:
  1. Hợp đồng thuê ở trạng thái "Có hiệu lực" (Active) và đã thanh toán tiền cọc bảo đảm.
  2. Ngày hiện tại lớn hơn hoặc bằng ngày bắt đầu có hiệu lực của hợp đồng (Check-in Date).
- [ ] Không cấp quyền mở cổng đối với các phòng chỉ mới có phiếu đặt cọc giữ chỗ (tránh xung đột khi phòng đang có người ở cũ).
- [ ] Yêu cầu cấp quyền được đưa vào trạng thái chờ đồng bộ và được gửi tới thiết bị trong vòng < 60 giây khi thiết bị sẵn sàng.
- [ ] Giao diện hiển thị trạng thái đồng bộ rõ ràng: "Đã nạp thiết bị", "Chờ đồng bộ (Pending)" hoặc "Lỗi ngoại tuyến".

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
