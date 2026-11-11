# FR.08.1.1: Xuất dữ liệu khai báo tạm trú

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ xuất dữ liệu khai báo tạm trú trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.08.1; Customer Problem: CP.08.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin lọc cư dân theo thời gian nhận phòng/phòng và yêu cầu xuất theo phiên bản biểu mẫu được đơn vị sử dụng xác nhận.
- [ ] Tạo file XLSX qua job có trạng thái và audit; không khẳng định một cấu trúc cột cố định luôn là mẫu hành chính hiện hành.
- [ ] File xuất là restricted/admin-only, tải có thời hạn; không công khai CCCD. Manager không được xuất danh sách cư trú.
- [ ] Ưu tiên thống nhất Should Have theo file FR gốc; tính năng vẫn thuộc phạm vi hiện tại, không bị loại khỏi danh sách.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
