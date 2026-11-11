# FR.05.2.1: Xử lý ticket và chi phí sửa chữa

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ xử lý ticket và chi phí sửa chữa trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.05.2; Customer Problem: CP.05.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager tiếp nhận, phân công tài khoản admin/manager, cập nhật Kanban và ghi công việc. Thợ ngoài chỉ là thông tin công việc, không thêm role.
- [ ] Luồng new → assigned/in_progress → awaiting_acceptance → completed; resident có thể yêu cầu xử lý lại (reopened). Mọi thay đổi có lịch sử và kiểm tra version.
- [ ] Resident nghiệm thu ticket của mình, đánh giá 1–5 sao hoặc phản hồi cần xử lý lại.
- [ ] Chi phí tòa nhà ghi sổ chi; chi phí cư dân chịu được duyệt và gắn đúng hợp đồng/phòng để thành phụ thu chưa lập hóa đơn, không sửa hóa đơn cũ.
- [ ] Manager quản lý ticket/chi phí nghiệp vụ không được cấp quyền xem sổ quỹ tổng hợp hoặc doanh thu tháng. Không có nhắc lịch bảo trì.

- [ ] Operator không tự gán completed/reopened hoặc rating/feedback thay reporter; hoàn tất/yêu cầu xử lý lại đi qua resident acceptance.

Chi tiết: [cross-layer contract](../design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
