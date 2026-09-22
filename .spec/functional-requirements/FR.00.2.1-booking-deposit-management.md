## FR.00.2.1: Quản lý đặt cọc giữ chỗ phòng

## Requirement

**ID:** FR.00.2.1  
**Title:** Tiếp nhận cọc giữ phòng và tự động khóa mặt bằng  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall allow authorized managers to record a room deposit, reserve the room, set the contract-signing deadline, and apply the configured overdue-deposit policy.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.00.2 | Quản lý cơ sở cần ghi nhận phiếu đặt cọc giữ phòng minh bạch và tự động bảo lưu mặt bằng phòng |
| Customer Problem | CP.00 | Ban quản lý cần kiểm soát mặt bằng phòng, đặt cọc và vòng đời hợp đồng để tránh trùng phòng và thất thoát tiền cọc |

## Acceptance Criteria

- [ ] Cho phép tạo phiếu đặt cọc với các thông tin: Người đại diện (Họ tên, SĐT, CCCD), phòng được giữ, số tiền cọc, ngày nhận phòng dự kiến và hạn chót ký hợp đồng.
- [ ] Khi phiếu cọc được xác nhận thu tiền, phòng tự động chuyển sang trạng thái "Đã cọc" trên Matrix Board và khóa không cho phép người khác cọc đè.
- [ ] Tác vụ nền hàng ngày tự động quét hạn chót ký hợp đồng: Nếu quá hạn mà chưa chuyển thành hợp đồng chính thức, gửi thông báo cảnh báo tới quản lý để xác nhận hủy giữ phòng hoặc tịch thu cọc.
- [ ] Khi chuyển tiếp thành hợp đồng thuê chính thức, số tiền cọc giữ chỗ tự động được kết chuyển thành tiền cọc bảo đảm của hợp đồng.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
