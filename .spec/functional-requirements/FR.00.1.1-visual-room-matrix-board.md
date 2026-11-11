# FR.00.1.1: Ma trận phòng

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ ma trận phòng trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.00.1; Customer Problem: CP.00.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager xem phòng theo tầng, tìm/lọc theo trạng thái trong cơ sở duy nhất.
- [ ] Các nhãn Trống/Đã cọc/Đang ở/Sắp hết hạn/Bảo trì được suy ra từ trạng thái phòng, giữ chỗ và hợp đồng; không có công suất/cảnh báo IoT.
- [ ] Hiển thị cư dân/liên hệ theo quyền, hợp đồng, trạng thái hóa đơn/công nợ. Resident không được mở ma trận quản trị.

- [ ] API Matrix trả RoomMatrixItem.displayStatus đúng năm giá trị; bỏ phòng inactive, ưu tiên maintenance → expiring → occupied → reserved → vacant, màu theo design hiện hành.

Chi tiết: [cross-layer contract](../design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
