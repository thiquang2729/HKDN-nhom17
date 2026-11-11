# FR.09.2.2: Hồ sơ cư dân, giấy tờ và phương tiện

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ hồ sơ cư dân, giấy tờ và phương tiện trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.09.4; Customer Problem: CP.09.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager quản lý hồ sơ cư dân, giấy tờ hai mặt và xe; gắn đúng tài khoản resident bằng quy trình xác minh liên hệ.
- [ ] Một hồ sơ tương ứng một tài khoản; CCCD mã hóa và hash khóa cho tra cứu trùng, không lưu số rõ trong log.
- [ ] Manager không đổi liên kết tài khoản của hồ sơ đã lưu hoặc sửa thông tin bằng cách nâng role; không xóa dây chuyền hợp đồng.
- [ ] Resident chỉ xem dữ liệu của mình; chỉnh sửa self-service theo FR.09.1.2.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
