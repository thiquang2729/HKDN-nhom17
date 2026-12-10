# Technology Stack — HKDN (Thực tế triển khai)

**Cập nhật:** 2026-12-10.

| Lớp | Lựa chọn thực tế đang chạy |
|---|---|
| Monorepo | `npm workspaces` (`apps/api`, `apps/web`, `packages/contracts`, `packages/api-client`), Node.js `22.12+` / `24+`, TypeScript (ESM) |
| Frontend UI | **React 19 + Vite 8 + Tailwind CSS 4 + React Router 7 + TanStack Query 5 + Recharts 3 + shadcn** (`@base-ui/react`, `react-aria-components`, `radix-ui` cho `Bubble`) + `@fontsource/be-vietnam-pro`. Một SPA phục vụ cả Admin Portal (`dashboard-01`) và Resident Portal (Mobile 4 tab + Desktop responsive) |
| Backend API | **Express 5** (`helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `multer`, `zod` 4, `pino`), HTTP `/api/v1` + SSE |
| Database | **MySQL** (`hkdn_db`) + **Prisma 6** (`database/schema.prisma`, 29 models, 18 migrations SQL trong `database/migrations/`, `database/checks.sql`) |
| Nền & Email | **OutboxWorker in-process** (poll bảng MySQL `OutboxJob` mỗi 5 giây) + **Nodemailer** (`MAIL_TRANSPORT=smtp` hoặc `local` ở dev); không dùng Redis/BullMQ |
| Realtime | **Server-Sent Events (SSE)** in-memory hub cho Room Chat (`/api/v1/mc/chat/rooms/:roomId/events`) và Admin Notifications (`/api/v1/me/admin/notifications/stream`), kèm polling fallback 30s |
| Lưu trữ tệp | **Cloudflare R2 (Private Bucket)** qua `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, bảng `FileObject`; fallback `LocalObjectStorageAdapter` (`.local/uploads`) khi dev chưa cấu hình R2 |
| Thanh toán ngân hàng | **ApiPay VietQR & Webhook** (`POST /v1/client/payment-requests` + `POST /api/v1/webhooks/apipay` HMAC-SHA256 `ApiPay-Signature`) song song với thu tiền mặt / chuyển khoản thủ công |
| Xác thực & Bảo mật | Mật khẩu `scrypt` (≥ 12 ký tự), cookie `httpOnly` (`hkdn_access` 15 phút + `hkdn_refresh` 30 ngày xoay vòng atomic), mã hóa CCCD AES-256-GCM + HMAC-SHA256, CSRF Origin check, `ETag`/`If-Match` |
| Deploy | Docker Compose (`compose.yaml`: `api` + `web` Nginx `infra/nginx/default.conf`), kết nối MySQL qua `DATABASE_URL_DOCKER` |
| Kiểm thử | **Vitest + Supertest** (unit & route tests), `npm run test:mysql` (`tools/test-portal.mjs`), `npm run db:validate`, `npm run typecheck`, `npm run lint`, `node tools/check-docs.mjs` |

MQTT, SDK công tơ IoT và thiết bị kiểm soát ra vào vân tay vẫn chưa phải dependency runtime.
