## FR.02.2.1: Tự động gạch nợ hóa đơn qua Webhook ngân hàng

## Requirement

**ID:** FR.02.2.1  
**Title:** Tự động xác thực và gạch nợ hóa đơn tức thì qua Webhook (xử lý đủ các kịch bản số tiền)  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall validate payment notifications, match them to the relevant invoice, and update the invoice status for full, partial or excess payment within 30 seconds without manual reconciliation.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.02.2 | Ban quản lý cần tự động xác minh giao dịch và cập nhật đúng trạng thái hóa đơn trong vòng 30 giây khi có thông báo thanh toán |
| Customer Problem | CP.02 | Rủi ro bị làm giả biên lai chuyển khoản (fake bill) và mất công sức đối soát thủ công |

## Acceptance Criteria

- [ ] Hệ thống xác thực tính hợp lệ và nguồn gửi của thông báo thanh toán trước khi xử lý giao dịch.
- [ ] **Kiểm soát giao dịch đồng thời (Concurrency Control & Idempotency):**
  - Có cơ chế kiểm tra mã giao dịch duy nhất để đảm bảo một giao dịch không bị xử lý trùng lặp hai lần.
  - Nếu phát hiện một thao tác gạch nợ khác (như thao tác thủ công của nhân viên theo FR.02.4.1) đang diễn ra đồng thời, hệ thống phải trì hoãn giao dịch Webhook và đối soát lại số dư nợ thực tế trước khi ghi nhận sổ quỹ.
- [ ] **Quy tắc xử lý đối soát theo số tiền nhận được:**
  - **Khớp đúng 100%:** Cập nhật trạng thái hóa đơn sang "Đã thanh toán" (Paid), ghi nhận vào Sổ quỹ thu chi và gửi thông báo xác nhận tới Cổng Cư dân.
  - **Chuyển thiếu tiền (Partial Payment):** Cập nhật trạng thái hóa đơn sang "Thanh toán một phần" (Partially Paid), trừ số tiền nhận được vào công nợ gốc, hiển thị số tiền còn thiếu và gửi thông báo nhắc cư dân thanh toán nốt phần còn lại.
  - **Chuyển thừa tiền (Overpayment):** Cập nhật trạng thái hóa đơn sang "Đã thanh toán", tự động kết chuyển khoản tiền dư thừa vào số dư trả trước / tiền cọc của phòng để trừ vào hóa đơn kỳ tiếp theo.
- [ ] Mọi giao dịch gạch nợ tự động đều cập nhật Dashboard quản trị và thông báo cho cư dân theo thời gian đã công bố.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
