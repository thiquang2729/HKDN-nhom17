# Architecture Decisions

**Status:** Approved for graduation-project baseline  
**Date:** 2026-09-22  
**Source:** [00-architecture-kickoff.md](00-architecture-kickoff.md)

## ADR-001 — Modular Monolith with Background Worker

**Decision:** Xây dựng một modular monolith NestJS, tổ chức module theo bounded context và chạy worker nền như process/container riêng từ cùng codebase.

**Rationale:** Nhóm có 2 sinh viên; kiến trúc này giảm đáng kể chi phí phát triển, test, deploy và debug so với microservices, nhưng vẫn tạo ranh giới rõ cho tương lai.

**Consequences:**
- API và worker có thể scale độc lập bằng Docker Compose.
- Module không được truy cập trực tiếp repository/database của module khác; giao tiếp qua public application interface hoặc domain event.
- Không dùng Kubernetes và không tách service độc lập ở phiên bản đồ án.

## ADR-007 — Shared Schema Multi-tenancy with PostgreSQL RLS

**Decision:** Một PostgreSQL database/schema dùng chung. Mọi bảng thuộc tenant có cột `tenant_id`; application bắt buộc thiết lập tenant context cho mỗi transaction và PostgreSQL RLS cưỡng chế chính sách truy cập.

**Defense in depth:**
1. JWT xác thực người dùng.
2. Membership/RBAC phía server xác định tenant được phép truy cập.
3. Application filter theo `tenant_id`.
4. PostgreSQL RLS chặn truy cập chéo tenant nếu lớp application có lỗi.

**Exception:** Bảng quản trị nền tảng như tenant registry có thể không mang `tenant_id`; mọi ngoại lệ phải được ghi nhận rõ trong migration/schema.

## ADR-008 — External S3-compatible Object Storage

**Decision:** Lưu ảnh CCCD, ảnh công tơ, media ticket và PDF hóa đơn trên object storage tương thích S3; ưu tiên Cloudflare R2. PostgreSQL chỉ lưu metadata, owner, checksum, content type và object key.

**Consequences:**
- Không lưu binary lớn trong database hoặc local disk của VPS.
- API chỉ phát URL ký có thời hạn sau khi kiểm tra tenant/RBAC.
- Object key phải chứa tenant identifier và không được coi là cơ chế phân quyền duy nhất.

## ADR-009 — Docker Compose on One VPS with GitHub Actions

**Decision:** Deploy production/demo lên một VPS Linux bằng Docker Compose; GitHub Actions build, test và deploy qua SSH sau merge `main`.

**Consequences:**
- Caddy/Nginx là reverse proxy và cấp TLS.
- Stateful data có backup độc lập; VPS đơn lẻ không đáp ứng HA production thực tế.
- Secrets nằm ở GitHub Actions secrets và file environment trên VPS, không commit vào Git.

## Open Decisions

- Payment provider: dùng `PaymentProvider` adapter, mock trước khi có vendor thật.
- IoT và biometric vendors: simulator + adapter interface.
- VPS/domain: topology giữ độc lập nhà cung cấp cho đến khi được mua/cấp phát.
