# Technology Stack

**Status:** Approved baseline  
**Principle:** TypeScript-first, self-hostable, phù hợp nhóm 2 người.

| Layer | Decision | Purpose |
|---|---|---|
| Monorepo | pnpm workspaces + Turborepo | Quản lý web, API, worker và shared packages nhất quán. |
| Admin & resident client | Next.js + TypeScript | Admin portal và resident PWA responsive. |
| API | NestJS + TypeScript | Modular REST API, validation, auth, integration adapters. |
| Background processing | NestJS worker + BullMQ | Jobs định kỳ, queue invoice/notification/integration retry. |
| Relational database | PostgreSQL | Transactional data, `tenant_id`, RLS, audit/outbox. |
| ORM/migrations | Prisma | Type-safe data access và migration có kiểm soát; RLS policy dùng SQL migration. |
| Cache/queue | Redis + BullMQ | Queue, retry, short-lived cache và distributed scheduling safeguards. |
| IoT broker | Eclipse Mosquitto | MQTTS telemetry cho simulator; có thể thay bằng EMQX khi cần scale/management. |
| Object storage | Cloudflare R2 (S3 API) | CCCD, media ticket, meter photos và invoice PDFs. |
| Reverse proxy/TLS | Caddy | HTTPS tự động và định tuyến container đơn giản. |
| AuthN/AuthZ | NestJS JWT + refresh token + RBAC | Xác thực tự vận hành; tenant context xác minh từ membership phía server. |
| Observability | Pino logs + health endpoints; Prometheus/Grafana optional | Log cấu trúc, health/readiness; bổ sung metrics nếu thời gian đồ án cho phép. |
| Testing | Jest, Supertest, Playwright | Unit/integration API và luồng giao diện chính. |
| CI/CD | GitHub Actions + Docker Compose over SSH | Lint, test, build, deploy sau merge `main`. |

## Explicit Non-Choices

- Không dùng microservices, Kubernetes, Kafka, Elasticsearch hoặc database per tenant trong đồ án baseline.
- Không dùng local filesystem VPS cho file nghiệp vụ.
- Không để frontend quyết định `tenant_id`; backend suy ra quyền tenant từ identity/membership.

## Provider Abstractions

`PaymentProvider`, `MeterProvider`, `BiometricProvider`, `NotificationProvider` và `ObjectStorage` là interfaces ở integration boundary. Vendor-specific SDK/API chỉ nằm trong adapter tương ứng.
