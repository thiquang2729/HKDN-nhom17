# NFR.04: Hiệu năng lập hóa đơn

**Cập nhật:** 2026-11-11. **Priority:** Must Have. **Scope status:** Active.

[Phạm vi hiện hành](../../docs/REQUIREMENTS.md). Đây là tiêu chí yêu cầu cho ứng dụng mới. Kiểm tra SQL/Prisma không thay thế nghiệm thu HTTP/UI của ứng dụng bạn triển khai.


## Requirement

Giữ tiêu chí hiện hữu tạo 1.000 hóa đơn trong vòng 30 giây mà không làm nghiệp vụ thông thường mất khả dụng. Chốt IoT 10.000 phòng/60 giây được để sau cùng IoT.

## Acceptance Criteria

- [ ] Load test lập 1.000 hóa đơn đủ dữ liệu thủ công trong 30 giây; không phát hành trùng khi retry.
- [ ] API nghiệp vụ thông thường không suy giảm thời gian phản hồi quá 20% trong tác vụ lô.
- [ ] Phòng thiếu chỉ số được tách thành chờ bổ sung; không làm ngừng lô đủ dữ liệu.
- [ ] Ghi rõ môi trường, kích thước fixture và cách đo. 1.000 hóa đơn là mục tiêu kiểm thử tải giữ từ baseline, không hàm ý vận hành nhiều cơ sở.

Không dùng tải chốt công tơ/MQTT hoặc độ trễ webhook làm điều kiện nghiệm thu phiên bản hiện tại.

## Thiết kế áp dụng

[ERD internal v2](../design/06-database-erd.md) · [SQL baseline](../../database/internal/migrations/0001_internal.sql) · [API v2](../api/openapi.yaml). API role/status/actor lấy từ session xác minh; không dùng X-Tenant-Id hoặc role tùy ý từ client.
