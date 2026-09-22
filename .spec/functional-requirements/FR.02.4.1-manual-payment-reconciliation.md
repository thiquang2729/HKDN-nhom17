## FR.02.4.1: Gạch nợ thủ công và xác thực thanh toán tiền mặt

## Requirement

**ID:** FR.02.4.1  
**Title:** Gạch nợ hóa đơn thủ công và ghi nhận thanh toán tiền mặt có đối soát  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall allow authorized managers to record manual cash or unmatched bank payments against an invoice with a reason, supporting evidence and an audit record.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.02.4 | Kế toán và quản lý cơ sở cần cơ chế linh hoạt để gạch nợ cho các giao dịch nộp tiền mặt hoặc chuyển khoản không qua QR động |
| Customer Problem | CP.02 | Tránh tình trạng hóa đơn bị treo nợ quá hạn do không thể gạch nợ tự động khi khách nộp tiền mặt |

## Acceptance Criteria

- [ ] Chỉ cấp quyền gạch nợ thủ công cho các vai trò được phân quyền (Chủ nhà, Kế toán, Quản lý cơ sở được ủy quyền).
- [ ] Giao diện cho phép chọn phương thức: "Tiền mặt" hoặc "Chuyển khoản trực tiếp ngoài luồng VietQR".
- [ ] Bắt buộc nhập số tiền thực thu, ghi chú giải trình và đính kèm tối thiểu 01 tệp ảnh chứng từ (ảnh biên lai nhận tiền mặt hoặc ảnh chụp giao dịch sao kê ngân hàng).
- [ ] Cho phép gạch nợ toàn bộ (chuyển sang "Đã thanh toán") hoặc gạch nợ một phần (chuyển sang "Thanh toán một phần" và ghi nhận nợ còn lại).
- [ ] **Kiểm soát trạng thái đồng thời (Concurrency State Check):**
  - Nếu hóa đơn đã được gạch nợ tự động theo FR.02.2.1 trong thời gian nhân viên mở biểu mẫu, hệ thống phải từ chối thao tác, hiển thị cảnh báo và yêu cầu làm mới dữ liệu để ngăn chặn ghi nhận trùng doanh thu.
- [ ] Tự động ghi vào Sổ quỹ thu chi vận hành và tạo bản ghi Audit Log bất biến (Immutable): Người thực hiện, thời gian, số tiền và bằng chứng đính kèm.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
