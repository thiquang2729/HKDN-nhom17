# FR.06.2.1: Cư dân đọc bảng tin

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ cư dân đọc bảng tin trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.06.2; Customer Problem: CP.06.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Resident nhận và đọc thông báo đã phát hành đúng phạm vi người nhận; không xem bản nháp/đã thu hồi.
- [ ] Bảng tin xếp mới nhất, có nhãn khẩn cấp và tải file theo quyền; lịch sử đã đọc được bảo vệ theo tài khoản.
- [ ] Thông báo in-app cập nhật trong 5 giây khi người dùng đang online trong môi trường nghiệm thu; không giả định đã gửi SMS/Zalo/push ngoài khi chưa có provider.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
