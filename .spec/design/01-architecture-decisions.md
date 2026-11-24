# Architecture Decisions — internal v2

**Updated:** 2026-11-11. [Phạm vi](../../docs/REQUIREMENTS.md) · [Role](../../docs/ROLES.md).

## ADR-001 — Modular monolith + worker (giữ)

NestJS chia module theo dữ liệu sở hữu; API/worker là process riêng; giao tiếp public interface hoặc outbox. Không microservices/Kubernetes.

## ADR-007 — Một cơ sở và quyền theo actor (thay SaaS)

Mỗi database phục vụ một tòa nhà/dãy trọ. property_settings dùng singleton id=1; các phòng không có tenant_id/facility_id; users có enum role đúng admin/manager/resident. Không tenant registry, membership hoặc X-Tenant-Id trong API v2.

API xác minh session rồi đặt app.actor_id/app.request_id bằng SET LOCAL trong transaction. Role/status được đọc mới từ users, không nhận từ client. RLS giới hạn dữ liệu theo role và quan hệ cư dân. Credential tables không được runtime đọc trực tiếp; command/view bị giới hạn trường và role. SQL owner khác runtime; runtime NOSUPERUSER NOBYPASSRLS và không sở hữu bảng/hàm. Các helper SECURITY DEFINER có search_path cố định, PUBLIC EXECUTE bị thu hồi; không FORCE RLS trên bảng cần helper owner để tránh recursion, phải kiểm tra role/ownership khi cấp grant.

## ADR-008 — Object storage (giữ)

Database lưu metadata/purpose/checksum và liên kết FK. Bytes ở S3-compatible storage. File báo cáo doanh thu/xuất cư trú admin-only; biết UUID hoặc URL cũ không thay quyền.

## ADR-009 — Docker Compose/VPS (giữ)

PostgreSQL/Redis private; HTTPS ở reverse proxy. Backup dữ liệu và object storage; không yêu cầu MQTT/banking/biometric cho bản hiện tại.

## ADR-010 — SQL là nguồn physical schema đích

database/internal/migrations/0001_internal.sql dành riêng database trống; schema.prisma cùng thư mục là mô hình ORM tương ứng. RLS, trigger, partial/exclusion index do SQL quản lý, không dùng prisma db push để thay SQL. Dùng schema Prisma đi cùng SQL và một migration runner mới; SQL là nguồn physical schema.

## ADR-011 — Bảo toàn tiền và lịch sử

Invoice lines phát hành, payment/allocation, sổ quỹ và audit bất biến. Nợ cũ hiển thị trên kỳ mới nhưng vẫn được thanh toán về hóa đơn gốc. Khóa hóa đơn và idempotency cho thu tiền; tiền thừa chờ admin, không tự chuyển cọc/credit. Không có webhook trong bản này.

## ADR-012 — Một API contract duy nhất

[.spec/api/openapi.yaml](../api/openapi.yaml) mô tả HTTP /api/v1. Generate client/types từ file này cho cả cổng quản trị và cư dân; không duy trì contract song song. Mọi thay đổi DTO/route/quyền phải cập nhật đồng thời FR/design/test.

## Hợp đồng liên tầng

Áp dụng [08-cross-layer-contract.md](08-cross-layer-contract.md) cho Matrix, Identity, file/evidence, ETag, invoice visibility, ticket acceptance và SQL/service responsibilities.
