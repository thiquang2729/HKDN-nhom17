# FR.09.5.1: Tệp bảo vệ và audit

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ tệp bảo vệ và audit trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](../../docs/REQUIREMENTS.md) và [ba role](../../docs/ROLES.md).

## Traceability

- Customer Need: CN.09.7; Customer Problem: CP.09.
- Database: [ERD hiện hành](../design/06-database-erd.md), [schema SQL](../../database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](../api/openapi.yaml).

## Acceptance Criteria

- [ ] File chỉ lưu metadata trong database, bytes ở object storage; kiểm tra purpose, MIME, size, checksum và trạng thái trước sử dụng.
- [ ] Xem/tải file kiểm tra quyền đối tượng liên quan, URL có hạn. Financial report/residency export chỉ admin dù có link hoặc biết UUID.
- [ ] Audit thao tác nhạy cảm thành công/bị từ chối, người thực hiện/role/thời gian/đối tượng/request ID; không ghi mật khẩu, token hay CCCD rõ.
- [ ] Audit bất biến. Lỗi quyền bị rollback trong DB phải được API ghi denial audit sau rollback, không giả định trigger trong transaction lỗi đã lưu được log.

- [ ] Upload completion nhận checksum/byteSize, backend xác minh bytes/MIME/quét và tự đo thời lượng video trước gắn ticket.

Chi tiết: [cross-layer contract](../design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.
