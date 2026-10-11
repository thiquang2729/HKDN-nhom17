## FR.03.1.2: Tự động thu hồi quyền mở cổng vân tay

## Requirement

**ID:** FR.03.1.2  
**Title:** Tự động thu hồi và khóa mã vân tay khi hợp đồng kết thúc (hỗ trợ ngoại tuyến)  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall revoke all access credentials associated with a room when its rental contract expires or is terminated; if the access device is offline, the system shall record the pending revocation with the highest operational priority and issue a security alert.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.03.1 | Ban quản lý cần tự động thu hồi quyền mở cổng ngay khi kết thúc hoặc thanh lý hợp đồng |
| Customer Problem | CP.03 | Người thuê cũ đã dọn đi vẫn có thể tự do vào tòa nhà, gây mất an ninh |

## Acceptance Criteria

- [ ] Khi hợp đồng chuyển sang trạng thái "Đã thanh lý" (Terminated) hoặc "Hết hạn" (Expired), hệ thống tự động sinh lệnh xóa quyền vân tay của tất cả thành viên trong phòng đó.
- [ ] Yêu cầu thu hồi được ghi nhận với mức ưu tiên cao nhất (High Priority).
- [ ] Nếu thiết bị phần cứng đang Online: Lệnh khóa và xóa vân tay được thực thi thành công trong vòng < 30 giây.
- [ ] **Xử lý khi thiết bị phần cứng Ngoại tuyến (Offline Handling):**
  - Đánh dấu trạng thái thu hồi là "Chờ đồng bộ ngoại tuyến" (Pending Sync - Offline) kèm cờ cảnh báo màu vàng/đỏ trên Dashboard của Bảo vệ và Quản lý cơ sở.
  - Khi thiết bị cổng kết nối trở lại, yêu cầu thu hồi được thực thi trước các yêu cầu thông thường khác.
- [ ] Mọi nỗ lực quẹt vân tay sau khi đã thu hồi (trên thiết bị online) bị từ chối mở cửa và lập tức ghi nhận nhật ký vi phạm an ninh (theo FR.03.2.1).

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
