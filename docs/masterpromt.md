# Prompt giao việc cho coding agent

```text
Bạn đang triển khai mới HKDN, phần mềm quản lý nội bộ một tòa nhà hoặc một dãy trọ.

Đọc theo thứ tự: README.md → docs/REQUIREMENTS.md → docs/ROLES.md → FR/NFR liên quan → .spec/design/08-cross-layer-contract.md → thiết kế module/ERD → .spec/api/openapi.yaml → database/internal/README.md.

Người phụ trách: <Người A | Người B>, theo docs/TWO_DEVELOPER_PLAN.md.
Nhiệm vụ hiện tại: <một giai đoạn hoặc luồng cụ thể trong docs/IMPLEMENTATION_PLAN.md>.
Kết quả cần đạt: <hành vi và test có thể kiểm chứng>.

Chỉ có admin/manager/resident. Manager vận hành nhưng không sửa/xóa/chuyển trạng thái hợp đồng đã lưu, không tạo/cấp admin/manager và không xem doanh thu/tháng. Resident chỉ dữ liệu của mình.

Điện/nước và thu tiền là thủ công có chứng từ. Không xây tài sản/bàn giao, IoT, QR/webhook, kiểm soát ra vào hoặc nhắc lịch bảo trì.

SQL là physical source; Prisma không thay RLS/trigger/exclusion index. Tạo database trống theo SETUP.md; không dùng owner/superuser cho app. Identity pool riêng, không role sản phẩm thứ tư.

Giữ contract/API/role/state/financial invariants; đồng bộ FR/design/OpenAPI/test khi thay đổi. Không lấy thành công của schema test làm bằng chứng HTTP/UI đã triển khai. Hoàn thành một vertical slice, chạy test đúng phạm vi, cập nhật checklist và báo rõ phần còn thiếu.
```
