# HKDN Two-Developer Delivery Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a testable HKDN MVP with two developers working in parallel without violating tenant isolation, financial integrity, or module boundaries.

**Architecture:** Implement the approved TypeScript modular monolith: NestJS API and worker, two Next.js clients, PostgreSQL with forced RLS, Redis/BullMQ, and provider adapters. Split ownership vertically by bounded context; modules communicate through public application interfaces and transactional outbox events, never by importing another module's repository.

**Tech Stack:** pnpm workspaces, Turborepo, Next.js, NestJS, PostgreSQL 16+, Prisma plus SQL-first migrations, Redis/BullMQ, Mosquitto, Cloudflare R2-compatible storage, Jest/Supertest/Playwright, Docker Compose.

**Spec:** `.spec/design/02-bounded-contexts.md`, `.spec/design/03-technology-stack.md`, `.spec/design/04-deployment-architecture.md`, `.spec/design/07-api-architecture.md`, `.spec/api/openapi.yaml`, `database/migrations/0001_initial.sql`.

## Global Constraints

- Keep the modular-monolith boundary: no module may directly query another module's tables or repositories.
- Every tenant-owned query must run in a transaction that sets verified `app.current_tenant_id`; database RLS must deny an absent context.
- The backend derives tenant authority from identity and membership. `X-Tenant-Id` is only a requested context, never authority.
- Preserve immutable snapshots, issued invoice lines, payments, webhook receipts, integration receipts and audit events; use state transitions or compensating records.
- Use UUIDs, integer VND amounts, RFC 3339 UTC timestamps, `camelCase` JSON, RFC 7807 errors and cursor pagination.
- Payment, freeze, notification and device work must be asynchronous and idempotent; provider integrations remain behind the documented interfaces.
- Do not modify `database/migrations/0001_initial.sql` after it is first applied. Use a new, reviewed migration for all later schema changes.
- Do not commit `.env`, access tokens, database credentials or storage keys.

## Phân công và ranh giới trách nhiệm

| Phạm vi | Người A — Vòng đời cư dân & bảo mật lõi | Người B — Vận hành & tài chính |
|---|---|---|
| Nền tảng dùng chung | Sở hữu workspace gốc, Docker Compose, convention API, khởi tạo database và bộ khung CI | Review PR nền tảng; sở hữu component UI cơ sở và thiết lập sinh API client |
| Backend modules | `Identity & Access`; `Tenant & Facilities`; `Resident & Contracts`; `Files`; `Reporting & Audit` | `Energy & Metering`; `Billing & Payments`; `Access Control`; `Maintenance`; `Communications`; adapter tích hợp và worker jobs của các module này |
| Frontend modules | Admin: đăng nhập, chuyển tenant, facility/room matrix, cư dân, đặt cọc, hợp đồng. Resident: hồ sơ và hợp đồng của chính mình | Admin: năng lượng, hóa đơn, kiểm soát ra vào, tickets, thông báo, dashboard. Resident: năng lượng, hóa đơn/VietQR, tickets, thông báo |
| Shared contracts | Công bố ban đầu packages/shared types NestJS và OpenAPI validation | Có thể thêm DTO/event theo hướng tương thích ngược qua PR; không được tự ý đổi contract do A sở hữu |
| Database | Sở hữu database bootstrap và RLS test harness | Sở hữu migration bổ sung cho vận hành/tài chính sau schema nền của A; mọi migration phải được cả hai review |

### Việc cụ thể của Người A

1. Khởi tạo monorepo, local Docker Compose, CI và test harness RLS.
2. Xây `Auth`: đăng ký, xác minh liên hệ, JWT, refresh token, RBAC, active tenant context.
3. Xây `Facilities`: tòa nhà, tầng, phòng, assets, room matrix, files/R2 boundary.
4. Xây `Residents & Contracts`: cư dân, giữ chỗ/cọc, hợp đồng, bàn giao, kích hoạt, trả phòng/quyết toán.
5. Xây `Audit & Reporting`: audit trail, dashboard, xuất khai báo tạm trú.
6. Review các thay đổi ảnh hưởng contract, tenant context, contract state và financial invariant.

### Việc cụ thể của Người B

1. Thiết lập generated API client, UI primitives, worker, outbox, adapter interfaces và WebSocket foundation.
2. Xây `Energy`: MQTT simulator, telemetry, manual reading, snapshot, freeze, overload/offline alert, UI năng lượng.
3. Xây `Billing`: billing period, invoice batch, VietQR, webhook, manual reconciliation, debt, UI hóa đơn.
4. Xây `Access Control`: device command, entitlement theo hợp đồng, access events, security alerts.
5. Xây `Maintenance & Communications`: tickets, bảo trì định kỳ, thông báo và notification preferences.
6. Dẫn dắt test hiệu năng invoice/webhook, smoke test UI và cấu hình release/deploy.

### Quy tắc phối hợp

- Mỗi người tạo branch từ `main` mới nhất: `dev-a/<scope>` hoặc `dev-b/<scope>`.
- Một pull request chỉ chứa một bounded context hoặc một thay đổi nền tảng rõ ràng.
- Chủ sở hữu module phải review PR chạm vào module đó.
- Cả hai phải review các thay đổi về migration/schema, RLS/authorization, thanh toán, hợp đồng và shared contract.
- Không thay đổi `0001_initial.sql` sau khi migration đã được chạy; tạo migration mới có mô tả rõ ràng.
- Thay đổi shared DTO, OpenAPI hoặc event phải tương thích ngược và được báo trong handoff.

**Shared interfaces before parallel work:**

```ts
// packages/contracts/src/events.ts
export type DomainEvent<TType extends string, TPayload> = {
  id: string;
  type: TType;
  tenantId: string;
  occurredAt: string;
  correlationId: string;
  payload: TPayload;
};

// packages/contracts/src/tenant-context.ts
export type VerifiedTenantContext = {
  userId: string;
  tenantId: string;
  permissionCodes: readonly string[];
  correlationId: string;
};
```

The initial event names are `ContractActivated`, `ContractTerminated`, `MeterSnapshotFrozen`, `InvoiceIssued`, `PaymentReconciled`, `TicketCreated`, `TicketStatusChanged`, and `NoticePublished`.

## Trình tự triển khai

### Milestone 0 — Nền tảng và cổng chất lượng (cả hai người, ngày 1–5)

#### Task 1 — Khởi tạo monorepo (Người A làm; Người B review)

**Files:** Tạo `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `apps/api`, `apps/worker`, `apps/admin`, `apps/resident`, `packages/contracts`, `packages/database`, `docker-compose.yml`, `.env.example`, `.github/workflows/ci.yml`.

- [ ] Tạo pnpm workspaces và các task Turborepo: `lint`, `test`, `test:integration`, `build`, `e2e`.
- [ ] Tạo NestJS API và worker với endpoint `/health/live`, `/health/ready`.
- [ ] Tạo Next.js Admin và Resident với route độc lập, TypeScript strict dùng chung.
- [ ] Cấu hình Docker Compose local cho PostgreSQL, Redis, Mosquitto; không public port database/Redis theo cấu hình production.
- [ ] Thêm CI chạy install, lint, unit/integration test, OpenAPI validation và build cho pull request.
- [ ] Xác nhận `pnpm lint && pnpm test && pnpm build` pass tại root.
- [ ] Commit: `chore: bootstrap HKDN monorepo`.

#### Task 2 — Thiết lập database và bộ test cô lập tenant (Người A làm; cả hai duyệt)

**Files:** Sửa `packages/database/*`; tạo `apps/api/test/rls/tenant-isolation.int-spec.ts`, `apps/api/test/fixtures/*`, và migration Identity bổ sung nếu cần.

- [ ] Chạy `database/migrations/0001_initial.sql` qua migration runner trên PostgreSQL 16+ test database rỗng.
- [ ] Dùng Prisma cho truy vấn typed thông thường; giữ SQL-first cho RLS, partitioning và exclusion constraint.
- [ ] Tạo transaction helper nhận `VerifiedTenantContext`, gọi `set_config('app.current_tenant_id', tenantId, true)`, chỉ mở transaction bên trong callback.
- [ ] Viết integration test chứng minh tenant A không đọc được tenant B, không có tenant context thì không trả tenant row, và `X-Tenant-Id` không hợp lệ bị chặn trước database.
- [ ] Thêm migration contact-verification challenge có hash, hạn dùng và durable storage theo `.spec/design/07-api-architecture.md` trước khi làm đăng ký.
- [ ] Commit: `feat(database): add tenant transaction and RLS test harness`.

#### Task 3 — Công bố shared API và event contract (Người B làm; Người A review)

**Files:** Tạo `packages/contracts/src/{events,tenant-context,api}.ts`, `packages/contracts/src/index.ts`; cấu hình script OpenAPI lint/generate.

- [x] Khai báo `DomainEvent`, `VerifiedTenantContext` và một payload type cho từng initial event.
- [x] Sinh typed OpenAPI client từ `.spec/api/openapi.yaml`; dùng cho cả hai Next.js app mà không import NestJS internals.
- [x] Thêm CI test fail khi OpenAPI không hợp lệ hoặc generated types bị cũ.
- [x] Xác nhận hai frontend app compile được bằng mocked OpenAPI transport.
- [ ] Commit: `feat(contracts): publish API and domain event contracts`.

### Milestone 1 — Vòng đời cư dân an toàn (Người A) và nền tảng vận hành (Người B, ngày 6–15)

#### Task 4 — Xây Identity & Access (Người A)

**Files:** Tạo `apps/api/src/modules/identity/**`; test tại `apps/api/test/identity/**`; Admin pages tại `apps/admin/app/(auth)/**`.

- [ ] Làm đăng ký, verification challenge, xác minh liên hệ, login, refresh-token rotation, logout, `/me`, tenant-membership discovery theo OpenAPI.
- [ ] Hash password/refresh token; chỉ lưu verification code đã hash; enforce expiry, single use và rate limit.
- [ ] Làm permission-code guard, verified active-tenant resolution, correlation/request IDs; trả RFC 7807 cho lỗi auth, permission, tenant.
- [ ] Test token rotation/revocation, contact non-enumeration, code hết hạn, rate limiting, cross-tenant header rejection.
- [ ] Hoàn thiện UI sign-in, session refresh, logout, active-tenant switcher.
- [ ] Commit: `feat(identity): add secure sessions and tenant context`.

#### Task 5 — Xây facilities, room matrix và file boundary (Người A)

**Files:** Tạo `apps/api/src/modules/{facilities,files}/**`; Admin routes `apps/admin/app/(admin)/facilities/**`, `rooms/**`.

- [ ] Làm API facility, floor, room, asset, meter registration, tariff, service catalog khớp OpenAPI.
- [ ] Làm derived room-matrix query tính `vacant`, `reserved`, `occupied`, `expiring`, `maintenance`; không lưu display state.
- [ ] Làm file service sau `ObjectStorage` interface: permission check, MIME/size policy, SHA-256, metadata, authorized short-lived download URL.
- [ ] Test room matrix derivation, facility-scope authorization, file purpose/tenant ownership, denied download URL.
- [ ] Hoàn thiện CRUD facility/phòng và matrix-board bằng generated client.
- [ ] Commit: `feat(facilities): add room matrix and protected files`.

#### Task 6 — Xây cư dân, giữ chỗ và hợp đồng (Người A)

**Files:** Tạo `apps/api/src/modules/residents/**`; Admin routes `apps/admin/app/(admin)/{residents,reservations,contracts}/**`; Resident routes `apps/resident/app/(portal)/profile/**`, `contract/**`.

- [ ] Làm giấy tờ cư dân, xe, ghi nhận giữ chỗ/cọc, xác nhận giữ chỗ, hợp đồng, participants, handover, activation, move-out settlement, termination transition.
- [ ] Enforce transactionally exclusion constraints, điều kiện cọc/ngày và primary-payer rules của database schema.
- [ ] Ghi `ContractActivated`, `ContractTerminated` vào transactional outbox cùng transaction với contract transition.
- [ ] Test hai yêu cầu giữ một phòng đồng thời, activation thiếu điều kiện, settlement confirmation stale `If-Match`, cross-tenant resident access.
- [ ] Hoàn thiện UI vòng đời cư dân, reservation, contract; Resident portal chỉ xem hợp đồng của chính mình.
- [ ] Commit: `feat(residents): add reservation and contract lifecycle`.

#### Task 7 — Xây nền tảng worker, provider adapter và realtime (Người B)

**Files:** Tạo `apps/worker/src/**`, `apps/api/src/modules/integrations/**`, `apps/api/src/modules/realtime/**`, simulator test tại `tools/simulators/**`.

- [ ] Cấu hình BullMQ queues, repeatable jobs, retry/backoff, dead-letter, transactional-outbox polling.
- [ ] Làm mock adapter `MeterProvider`, `PaymentProvider`, `BiometricProvider`, `NotificationProvider`, `ObjectStorage`; vendor SDK không xuất hiện trong domain module.
- [ ] Làm WebSocket gateway xác thực access token và derive subscription phía server.
- [ ] Test outbox publish trùng, retry sau adapter failure, WebSocket subscription không có quyền, correlation-ID propagation.
- [ ] Commit: `feat(worker): add outbox, adapters and realtime foundation`.

### Milestone 2 — Vertical slice công tơ và hóa đơn (Người B, ngày 16–27)

#### Task 8 — Xây Energy & Metering (Người B)

**Files:** Tạo `apps/api/src/modules/energy/**`, `apps/worker/src/jobs/meter-*.ts`; Admin routes `apps/admin/app/(admin)/energy/**`; Resident routes `apps/resident/app/(portal)/energy/**`.

- [ ] Làm telemetry ingestion qua meter adapter, manual reading kèm file ID, device status, alert, scheduled period-close freeze, on-demand move-out freeze.
- [ ] Tách telemetry khỏi immutable billable snapshot; ghi `MeterSnapshotFrozen` qua outbox.
- [ ] Tạo MQTT meter simulator local sinh dữ liệu normal, overload, offline, delayed reading.
- [ ] Test xử lý telemetry trùng, bắt buộc evidence cho manual reading, move-out offline fallback, scheduled freeze theo facility timezone, resident room scope.
- [ ] Hoàn thiện staff meter/alert và resident live energy/history screens.
- [ ] Commit: `feat(energy): add telemetry, snapshots and alerts`.

#### Task 9 — Xây Billing & Payments (Người B; Người A review financial invariant)

**Files:** Tạo `apps/api/src/modules/billing/**`, `apps/worker/src/jobs/invoice-*.ts`; Admin routes `apps/admin/app/(admin)/billing/**`; Resident routes `apps/resident/app/(portal)/invoices/**`.

- [ ] Làm billing periods, tariff evaluation, invoice batch preflight/issuance bất đồng bộ, immutable invoice lines, debt queries, dynamic VietQR payload.
- [ ] Làm signed payment-webhook ingress, durable/deduplicated provider receipt, queued reconciliation, manual bank/cash reconciliation, payment exception.
- [ ] Serialize invoice allocation, enforce `Idempotency-Key`, `If-Match`, emit `InvoiceIssued`, `PaymentReconciled` qua outbox.
- [ ] Test missing snapshot batch exception, webhook gửi lại, webhook/manual reconciliation race, overpayment exception, stale invoice ETag, chỉ void invoice chưa có payment.
- [ ] Hoàn thiện billing batch, invoice detail, debt, manual payment, resident QR payment views.
- [ ] Commit: `feat(billing): add invoicing and idempotent reconciliation`.

### Milestone 3 — Module vận hành hỗ trợ (Người B) và báo cáo/tuân thủ (Người A, ngày 28–37)

#### Task 10 — Xây Access Control (Người B)

**Files:** Tạo `apps/api/src/modules/access-control/**`, worker consumer cho contract event, Admin routes `apps/admin/app/(admin)/access/**`.

- [ ] Consume idempotently `ContractActivated`, `ContractTerminated` để create/revoke entitlement và enqueue device command.
- [ ] Làm resource device, credential-reference, command-status, access-event, security-alert; không expose biometric template.
- [ ] Test duplicated contract event, offline device retry, termination priority revocation, resident access-history scope.
- [ ] Commit: `feat(access): add contract-driven access control`.

#### Task 11 — Xây Maintenance và Communications (Người B)

**Files:** Tạo `apps/api/src/modules/{maintenance,communications}/**`, worker jobs reminder/delivery; Admin routes `apps/admin/app/(admin)/{tickets,notices}/**`; Resident routes `apps/resident/app/(portal)/{tickets,notices}/**`.

- [ ] Làm ticket kèm files, append-only transition, acceptance, costs, maintenance plans/executions, preventive reminder trước bảy ngày.
- [ ] Làm notice, target selection, publication, resident feed, notification preference; ghi `TicketCreated`, `TicketStatusChanged`, `NoticePublished` vào outbox.
- [ ] Test visibility cho reporter/assignee/facility-manager, ticket transition không hợp lệ, tenant-isolated notice targeting, retry delivery trùng.
- [ ] Commit: `feat(operations): add maintenance and communications`.

#### Task 12 — Xây audit, dashboard và residency export (Người A)

**Files:** Tạo `apps/api/src/modules/{audit,reporting}/**`, worker export job, Admin routes `apps/admin/app/(admin)/{dashboard,reports}/**`.

- [ ] Centralize immutable audit event cho auth, tenant binding, file access, contract transition, payment, export, provider ingress failure.
- [ ] Làm facility dashboard read model qua public module query/event; không access trực tiếp cross-module repository.
- [ ] Làm residency-export job bất đồng bộ có audit, tạo restricted file qua Files interface.
- [ ] Test audit immutability, dashboard tenant/facility scope, export permission, restricted-file download authorization.
- [ ] Commit: `feat(reporting): add audit dashboard and residency export`.

### Milestone 4 — Tích hợp, nghiệm thu và triển khai (cả hai người, ngày 38–45)

#### Task 13 — Tích hợp event flow và OpenAPI completeness (Người A dẫn dắt; Người B review)

- [ ] Đối chiếu mọi endpoint/schema với `.spec/api/openapi.yaml`; chỉ đổi contract theo thay đổi backward-compatible đã review.
- [ ] Chạy ba E2E flow: reservation-to-active-contract, billing-to-payment-webhook, move-out settlement có offline meter fallback.
- [ ] Xác nhận mỗi emitted event có một consumer idempotent và replay không tạo duplicate state.
- [ ] Commit: `test(integration): cover core cross-module workflows`.

#### Task 14 — Cổng security, performance và release (Người B dẫn dắt; Người A review)

- [ ] Chạy RLS test cho mọi tenant-owned module đã làm và permission matrix test cho bảy fixed roles.
- [ ] Load test invoice batch/webhook reconciliation theo NFR; ghi assumption và result tại `docs/verification/`.
- [ ] Thêm Docker health check, production Compose override, non-secret deployment config, backup/restore runbook, GitHub Actions image/deploy workflow.
- [ ] Chạy Playwright smoke test: admin/resident login, room matrix, invoice QR, ticket submission, notice feed.
- [ ] Commit: `chore(release): add verification and deployment gates`.

## Nhịp độ tích hợp

1. Họp đồng bộ 15 phút mỗi ngày: blocker, thay đổi contract và ownership migration.
2. Merge phần foundation trước khi bắt đầu Milestone 1; không rebase hoặc đổi shared contract khi chưa thông báo cho người còn lại.
3. Mỗi thứ Tư, tích hợp hai branch vào branch tạm `integration/week-<n>` và chạy API/RLS test.
4. Mỗi thứ Sáu, demo một vertical slice hoàn chỉnh từ browser đến database/worker; UI-only hoặc API-only chưa được tính là hoàn thành.
5. Trước khi merge vào `main`, cả hai cùng review thay đổi liên quan migration, authorization, contract state, payment, file hoặc provider ingress.

## Trọng tâm review

1. **Truy cập chéo tenant:** tenant context sai định dạng, thiếu hoặc không có quyền không được làm lộ sự tồn tại hay dữ liệu của tenant khác.
2. **Retry tài chính:** webhook hoặc manual payment request trùng/làm đồng thời chỉ được tạo tối đa một receipt, payment và allocation.
3. **Chuyển trạng thái:** `If-Match` cũ, command trùng, contract/ticket/invoice transition không hợp lệ không được làm thay đổi durable state.
4. **Khôi phục bất đồng bộ:** outbox message bị replay, worker restart, meter/device adapter offline không được làm mất việc hoặc cấp quyền ngoài ý muốn.
5. **Phạm vi cư dân:** resident chỉ được truy cập dữ liệu active contract, invoice, ticket, notice và access history được phép của chính mình.

## Tự rà soát kế hoạch

- **Độ bao phủ:** toàn bộ 24 functional requirements đã được ánh xạ vào các milestone module; Must Have flow được làm trước Should Have module hỗ trợ. Có mâu thuẫn mức ưu tiên của `FR.08.1.1` giữa SRS và API architecture; nhóm phải chốt lại trước khi cố định release scope.
- **Dependency:** Người B có thể làm song song shared contract và worker adapter, sau đó làm Energy/Billing khi Người A đã public interface cho contract/facility. Vòng đời core của Người A không phụ thuộc operational module của Người B.
- **Kiểm soát conflict:** root workspace/database bootstrap và shared contract có owner rõ ràng; các thay đổi sau bị giới hạn trong bounded-context folder và route segment tương ứng.
- **Bảo mật:** RLS, verified tenant context, RBAC, audit, file authorization và financial processing idempotent đều có test gate rõ ràng, không để lại làm sau.
