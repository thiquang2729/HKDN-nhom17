## FR.01.2.1: Cảnh báo quá tải công suất và mất kết nối công tơ

## Requirement

**ID:** FR.01.2.1  
**Title:** Cảnh báo quá tải công suất điện tức thời và mất tín hiệu công tơ  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall alert authorized technical staff when a room exceeds its configured power threshold or when an eligible meter has not reported a reading for more than 15 minutes.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.01.2 | Kỹ thuật viên cần nhận biết tức thời cảnh báo công suất vượt ngưỡng an toàn hoặc mất kết nối thiết bị 24/7 |
| Customer Problem | CP.01 | Thất thoát điện, nguy cơ chập cháy và chậm phát hiện sự cố hỏng hóc công tơ |

## Acceptance Criteria

- [ ] Hệ thống so sánh giá trị công suất tức thời (W) với ngưỡng định mức của phòng theo thời gian thực (chu kỳ cập nhật tối đa 10 giây).
- [ ] Khi vượt ngưỡng, hiển thị huy hiệu cảnh báo đỏ nổi bật trên sơ đồ phòng Matrix Board và gửi thông báo đẩy (Push/SMS/Email) đến danh sách nhân viên kỹ thuật phụ trách tòa nhà trong vòng < 5 giây.
- [ ] Tác vụ giám sát kết nối (Heartbeat Monitor) tự động quét tín hiệu telemetry của toàn bộ công tơ: Nếu công tơ không gửi bản tin cập nhật trong quá 15 phút, tự động gắn cờ "Ngoại tuyến / Mất kết nối" trên Matrix Board và gửi cảnh báo tới kỹ thuật viên để kiểm tra đường truyền Wi-Fi hoặc nguồn điện công tơ.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
