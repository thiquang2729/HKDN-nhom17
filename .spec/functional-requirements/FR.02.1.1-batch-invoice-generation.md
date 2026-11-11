# FR.02.1.1: Lập và xuất hóa đơn PDF

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ lập và xuất hóa đơn pdf trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.02.1; Customer Problem: CP.02.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager kiểm tra hợp đồng, kỳ, dịch vụ, giá và chỉ số thủ công; phát hành theo lô đủ dữ liệu, tách phòng chờ bổ sung.
- [ ] Bảng kê gồm thuê, điện/nước, dịch vụ và phụ thu được duyệt; lưu lượng dùng, đơn giá, bậc và cách làm tròn tại phát hành.
- [ ] Nợ cũ hiển thị để tham khảo/tổng phải thu nhưng vẫn thuộc hóa đơn gốc; không cộng lại thành khoản gốc mới hoặc phân bổ tiền hai lần.
- [ ] Hóa đơn đã phát hành và lines bất biến. Chỉ hủy khi chưa có tiền phân bổ; phụ thu được trả về chưa lập hóa đơn khi hủy hợp lệ.
- [ ] Có số hóa đơn, hạn trả, xem lịch sử và tải PDF theo quyền; retry không phát hành trùng cùng hợp đồng/kỳ.
- [ ] Resident chỉ xem/tải hóa đơn của mình. Không có VietQR, webhook hoặc phụ thuộc snapshot IoT.

- [ ] Resident không xem draft invoice/lines/PDF/evidence; dòng điện/nước trả meterEvidence. Void không chuyển lại issued; record sửa được phát hành bằng quy trình tạo mới hợp lệ.

Chi tiết: [cross-layer contract](../design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
