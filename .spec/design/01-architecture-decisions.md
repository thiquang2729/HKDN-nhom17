# Architecture Decisions — HKDN (Cập nhật thực tế)

**Updated:** 2026-12-10. [Phạm vi](../../docs/REQUIREMENTS.md) · [Role](../../docs/ROLES.md).

## ADR-001 — Modular monolith + In-process OutboxWorker (cập nhật từ đề xuất NestJS)

Triển khai bằng **Express 5 + TypeScript (ESM)** trong `npm workspaces` thay cho đề xuất NestJS ban đầu. Mã nguồn chia thành `apps/api/src/portal/` (core auth, rooms, residents, reservations, contracts, staff) và 12+ module nghiệp vụ trong `apps/api/src/modules/*`. Tác vụ nền (`OutboxWorker` gửi email SMTP và tự thu hồi thông báo quá hạn) chạy in-process (poll bảng MySQL `OutboxJob` mỗi 5 giây) cùng tiến trình API; chưa tách Redis/BullMQ hay microservices.

## ADR-007 — Mô hình một cơ sở vận hành trên schema MySQL có `Organization`/`Membership`

Về mặt sản phẩm, mỗi triển khai phục vụ nội bộ một tòa nhà/dãy trọ (trên `production`, `POST /api/v1/auth/registrations` tự khóa `403` khi đã có cơ sở trừ khi bật `ALLOW_PUBLIC_REGISTRATION=true`). Về mặt dữ liệu MySQL (`database/schema.prisma`), hệ thống sử dụng `Organization`, `Membership` và khóa cô lập `tenantId` (`X-Tenant-Id`), xác minh session qua cookie `httpOnly`, đọc lại quyền/trạng thái `membership` mới nhất từ DB trong transaction `mutate()` (`SELECT id FROM Organization WHERE id=? FOR UPDATE`), và chuẩn hóa 3 role sản phẩm `admin` (ánh xạ `landlord`), `manager`, `resident`. *(Thiết kế PostgreSQL RLS với `property_settings id=1` trong `database/internal/` chỉ giữ làm tài liệu tham khảo ban đầu.)*

## ADR-008 — Object storage (Cloudflare R2 + Local dev fallback)

Database lưu metadata tập trung trong bảng `FileObject` (`purpose`, `storageProvider`, `bucket`, `objectKey`, `mimeType`, `mediaKind`, `byteSize`, `checksumSha256`, `status`). Tệp nhị phân lưu trên **Cloudflare R2 (Private Bucket)** qua `@aws-sdk/client-s3` và cấp **Presigned GET URL** có hạn sau khi backend xác minh quyền truy cập đối tượng liên quan (`GET /api/v1/me/files/:id/url`). Khi chạy dev chưa cấu hình R2, tự động fallback sang `LocalObjectStorageAdapter` (`.local/uploads` + signed URL HMAC `GET /api/v1/me/files/local-content`).

## ADR-009 — Docker Compose & Nginx reverse proxy

Docker Compose (`compose.yaml`) chạy 2 service `api` và `web` (Nginx `infra/nginx/default.conf` hỗ trợ upload tệp lớn và tắt buffering cho SSE), kết nối MySQL qua `DATABASE_URL_DOCKER`. Không cần container Redis hay MQTT; cần mở HTTPS công khai cho endpoint webhook ApiPay (`POST /api/v1/webhooks/apipay`).

## ADR-010 — Prisma 6 + SQL Migrations cho MySQL là nguồn physical schema đang chạy

Nguồn physical schema runtime là [database/schema.prisma](../../database/schema.prisma) (29 models) cùng 18 migration SQL trong `database/migrations/` và ràng buộc kiểm tra tại `database/checks.sql`. Thư mục `database/internal/` chỉ lưu thiết kế PostgreSQL gốc ban đầu để tham khảo, không chạy ở runtime.

## ADR-011 — Bảo toàn tiền, lịch sử & đối soát ApiPay

Dòng hóa đơn phát hành, thanh toán, sổ quỹ (append-only kèm bút toán bù trừ `adjustedFromId`) và `AuditEvent` giữ nguyên lịch sử. Nợ cũ hiển thị tham chiếu (`priorDebtDisplayVnd`), thanh toán về hóa đơn gốc. Thu thủ công bắt buộc `If-Match` + `idempotencyKey` + chống trùng `externalReference`; tiền thừa chờ `admin` xử lý. **Cập nhật 2026-12-08:** bổ sung đối soát tự động qua **ApiPay VietQR & Webhook** (`POST /api/v1/webhooks/apipay` xác thực HMAC-SHA256 `ApiPay-Signature`, idempotency `BankWebhookEvent` + `Payment`, xử lý cả trường hợp tiền về sau khi hóa đơn đã `void` bằng bút toán chờ hoàn).

## ADR-012 — HTTP `/api/v1` & SSE Realtime

Backend phục vụ REST `/api/v1` (JSON camelCase, Zod 4 validation) kèm 2 luồng **SSE** nội bộ cho **Room Chat** (`/api/v1/mc/chat/rooms/:roomId/events`) và **Thông báo quản trị realtime** (`/api/v1/me/admin/notifications/stream`). *Lưu ý:* `.spec/api/openapi.yaml` là đặc tả nền và cần tiếp tục cập nhật để bao phủ đầy đủ các endpoint mới thêm trên nhánh thực tế.

## Hợp đồng liên tầng

Tham chiếu thêm [08-cross-layer-contract.md](08-cross-layer-contract.md) và [HANDOFF.md](../../docs/HANDOFF.md).
