## FR.05.2.1: Điều phối sự cố Kanban và phân bổ chi phí sửa chữa

## Requirement

**ID:** FR.05.2.1  
**Title:** Điều phối ticket sự cố trên bảng Kanban, nghiệm thu cư dân và phân bổ chi phí  
**Priority:** Should Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall allow authorized managers to assign and track repair requests through defined workflow states, support resident acceptance feedback, and record chargeable repair costs separately from issued invoices.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Customer Need | CN.05.2 | Ban quản lý và cư dân cần theo dõi tiến độ sự cố, nghiệm thu chất lượng và minh bạch chi phí sửa chữa |
| Customer Problem | CP.05 | Xử lý sự cố chậm trễ, tranh cãi chi phí và thiếu kênh nghiệm thu chất lượng sửa chữa |

## Acceptance Criteria

- [ ] Quản lý có thể kéo thả ticket giữa các cột trạng thái và phân công kỹ thuật viên phụ trách.
- [ ] Cập nhật tiến độ trên bảng Kanban tự động gửi thông báo trạng thái tức thời tới ứng dụng cư dân.
- [ ] **Nghiệm thu và Đánh giá từ Cư dân:**
  - Sau khi thợ kỹ thuật đánh dấu xử lý xong, ticket chuyển sang cột "Chờ nghiệm thu".
  - Cư dân nhận thông báo kiểm tra thực tế, có thể bấm "Xác nhận hoàn thành" kèm chấm điểm hài lòng (1 đến 5 sao) và ghi nhận phản hồi, hoặc bấm "Yêu cầu xử lý lại" nếu chưa đạt.
- [ ] **Phân bổ chi phí tách biệt (Decoupled Surcharge Ledger):**
  - Khi hoàn tất, nếu có chi phí:
    - Nếu chọn "Bảo hành tòa nhà": Ghi nhận một khoản chi vào Sổ quỹ vận hành tòa nhà.
   - Nếu chọn "Khách thuê chịu": Hệ thống sinh một bản ghi phụ thu với trạng thái "Chưa lập hóa đơn" (Unbilled) kèm mã ticket làm căn cứ.
   - Không được sửa đổi trực tiếp các hóa đơn đã phát hành. Khoản phụ thu được đưa vào hóa đơn kỳ tiếp theo theo FR.02.1.1.
   - **Đồng bộ vòng đời phụ thu:** Bản ghi phụ thu chuyển sang trạng thái "Đã lập hóa đơn" khi được gom vào hóa đơn chu kỳ mới. Nếu hóa đơn liên kết bị hủy theo FR.02.1.1, bản ghi được trả lại trạng thái "Chưa lập hóa đơn" cho kỳ tiếp theo.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
