# NFR.03: Bảo vệ dữ liệu cá nhân và tệp nhạy cảm

**Cập nhật:** 2026-11-11. **Priority:** Must Have. **Scope status:** Active.

[Phạm vi hiện hành](../../docs/REQUIREMENTS.md). Đây là tiêu chí yêu cầu cho ứng dụng mới. Kiểm tra SQL/Prisma không thay thế nghiệm thu HTTP/UI của ứng dụng bạn triển khai.


## Requirement

Bảo vệ hồ sơ cư dân, CCCD, chứng từ thanh toán và tệp nghiệp vụ khi truyền/lưu trữ. Một cơ sở vẫn phải có bảo mật dữ liệu cá nhân.

## Acceptance Criteria

- [ ] Dữ liệu nhạy cảm được mã hóa khi lưu và truyền; không lưu password/token ở dạng rõ.
- [ ] Mọi lần xem/tải file đều kiểm tra quyền; URL tải có thời hạn và không công khai ảnh CCCD/chứng từ.
- [ ] Ghi audit người truy cập, đối tượng và thời gian; che dữ liệu khi không cần hiển thị đầy đủ.
- [ ] Không cho cư dân/nhân viên thiếu quyền truy cập file bằng cách đổi ID hoặc dùng URL không được cấp cho mình.

Sinh trắc học và thiết bị vân tay thuộc phần để sau; không yêu cầu thu thập/lưu dữ liệu sinh trắc để vận hành bản hiện tại. Chỉ thu thập trường thông tin cần thiết cho nghiệp vụ; kiểm tra quyền, mã hóa và lưu audit theo đặc tả.

## Thiết kế áp dụng

[ERD internal v2](../design/06-database-erd.md) · [SQL baseline](../../database/internal/migrations/0001_internal.sql) · [API v2](../api/openapi.yaml). API role/status/actor lấy từ session xác minh; không dùng X-Tenant-Id hoặc role tùy ý từ client.
