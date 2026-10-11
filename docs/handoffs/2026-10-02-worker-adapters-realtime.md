# Handoff — Worker, adapters and realtime foundation

## Current Task 7 outcome — 2026-10-11

Developer B, dev-thi; no commit/push. Implemented queues/outbox, five mock adapters, server-authorized realtime foundation and simulators. **Resource-owner audience resolvers are intentionally still pending**, per the user's explicit decision to build foundation first and deny delivery without owner authorization. The full production resource-subscription criterion remains unchecked; this is not a claim that resident/facility authorization business rules exist.

### 1. Sources and approved scope

Sources: CONTEXT; delivery plan Task7; designs 01/02/03/05 and API design07 sections4/8/10; initial SQL outbox/receipts and RLS; database README/helper/migration runner; existing events/context/client contracts; API/worker runtime and packages; Compose/env example; Task2/3 handoffs; prior public Identity implementation.

User decisions: deployment WORKER_TENANT_IDS allowlist grants worker tenant authority; no BYPASSRLS/client-selected worker authority. Realtime resource owners plug into a public audience resolver registry; no resolver means no data delivery. No domain module, existing event/context, migration, business endpoint or Compose service was changed in this Task7 phase.

### 2. Technical decisions

- Queues: `hkdn-outbox-poll`, `hkdn-domain-events`, `hkdn-integrations`, `hkdn-schedules`, `hkdn-dead-letter`; Redis URL supports redis/rediss, credentials and DB index. BullMQ's default key prefix is unchanged.
- Jobs retry 5 times with exponential backoff starting at1000ms. Event/integration job completion/failure is retained for deterministic event-ID dedup. Poll scheduler runs each1000ms and retains only100 completed/1000 failed poll jobs, not infinite poll history.
- Worker allowlist defaults empty: no outbox access. Config values are validated UUIDs. When enabled, startup rejects superuser/BYPASSRLS database roles. A synthetic infrastructure principal `00000000-0000-4000-8000-000000000007` identifies the worker context; do not use it as an existing users-table FK in future audit/domain code.
- Outbox is read tenant-by-tenant via runInTenantTransaction, ordered by occurred_at/id, locked with SKIP LOCKED, unpublished/nonterminal batch limit10. Redis enqueue uses event UUID as jobId; published_at is written in the same PostgreSQL transaction after enqueue acknowledgment. This is **not** a distributed PostgreSQL/Redis transaction: crash/late acknowledgment is recovered by retained job-ID dedup and idempotent consumer receipts.
- Outbox `payload` stores the complete unchanged DomainEvent envelope, including correlationId, via appendOutbox. No schema column added. The decoder rejects inconsistent row/envelope ID/type/tenant/time and invalid correlation. Producer must use this documented format, not a bare domain payload.
- Publication failures increment attempts and store sanitized JSON diagnostic/retryAt in last_error (existing text column). Fifth failure sets failed_at and stops polling. Enqueue acknowledgments are bounded to1s; transaction processing stops before the helper's normal5s timeout. A late Redis acknowledgment is possible and is treated as uncertain delivery; deterministic ID prevents a duplicate.
- Each consumer has a receipt under provider_code `worker.<consumer>`, direction outbound, external_id `<tenantId>/<idempotencyKey>`. Namespace is required because schema uniqueness is global across tenants. Receipt is marked processed after handler success; provider side effects still require the same idempotency key, as provider/network work is not atomic with PostgreSQL.
- Missing consumers fail visibly rather than pretending domain effects ran. Register domain consumers before issuing their events. Recurring snapshot/reminder APIs register schedules only after a consumer exists; they contain no freeze/reminder business logic.
- Terminal failed event/integration/schedule jobs stay in their source queue and are reconciled into a deduplicated DLQ each poll cycle, including pages beyond the first100. DLQ holds references, attempts, tenant/correlation and generic error code, not raw provider error text or payload. Outbox publication terminal failures use failed_at/last_error rather than a DLQ copy.
- Five abstract provider tokens/types are additive contracts; interfaces are re-exported at the integration public boundary. Mocks implement fault injection, idempotency conflict/replay and sanitized structured logs. Production requires explicit INTEGRATIONS_MODE=mock to avoid silently substituting mocks for real providers. `IntegrationsModule.withAdapters` accepts explicit replacements for all five tokens and optional vendor-owned imports; real SDKs belong only in those implementations.
- WebSocket uses Socket.IO websocket-only transport at `/api/v1/realtime`; HTTPS reverse proxy provides wss. Access token is accepted via Bearer header or existing HttpOnly hkdn_access cookie, **not query strings or post-upgrade auth payload**. Engine.IO allowRequest authenticates and reserves a distributed lease before upgrade, including raw connections without a Socket.IO CONNECT packet.
- Redis leases enforce3 connections/user across processes, expire after60s and renew at20s. TCP close/failed handshake/Socket.IO disconnect releases capacity; Redis failures deny upgrade/delivery. Heartbeat revalidates the live session. Browser Origin must match WEB_ORIGIN.
- Server-side subscription rooms come only from owner resolvers and freshly verified tenant contexts. Arbitrary subscribe/join messages return subscription-denied. Emit revalidates identity/tenant and owner authorization, not stale room membership. There are8 event names in7 spec table rows; all support eventId/occurredAt/correlationId and producer-supplied monotonic version. Lower/duplicate versions are suppressed per connection/type/resource. REST remains recovery source.
- Meter simulator's scoped topic is an internal mock convention, not a new vendor contract. Local anonymous MQTT is restricted to the existing local broker; remote simulation requires MQTTS/device credentials. Telemetry persistence/ownership validation remains Energy work.

### 3. Task7 files (full list)

Previously created Identity files/app.ts and Identity test config are preserved; see historical prerequisite below. This phase adds/changes:

- `apps/api/package.json`
- `apps/api/src/app.module.ts`
- `apps/api/src/modules/integrations/index.ts`
- `apps/api/src/modules/integrations/interfaces/index.ts`
- `apps/api/src/modules/integrations/integrations.module.ts`
- `apps/api/src/modules/integrations/transactional-outbox.ts`
- `apps/api/src/modules/integrations/mock/mock-behavior.ts`
- `apps/api/src/modules/integrations/mock/mock-providers.ts`
- `apps/api/src/modules/realtime/index.ts`
- `apps/api/src/modules/realtime/realtime.module.ts`
- `apps/api/src/modules/realtime/realtime.gateway.ts`
- `apps/api/src/modules/realtime/realtime.guard.ts`
- `apps/api/src/modules/realtime/audience-registry.ts`
- `apps/api/src/modules/realtime/connection-leases.ts`
- `apps/api/test/integrations/mock-providers.spec.ts`
- `apps/api/test/realtime/realtime.int-spec.ts`
- `apps/worker/package.json`
- `apps/worker/src/main.ts`
- `apps/worker/src/worker.module.ts`
- `apps/worker/src/infrastructure/worker-authority.ts`
- `apps/worker/src/infrastructure/queue-config.ts`
- `apps/worker/src/infrastructure/outbox.repository.ts`
- `apps/worker/src/infrastructure/handler-registry.ts`
- `apps/worker/src/infrastructure/infrastructure.service.ts`
- `apps/worker/src/infrastructure/processors.ts`
- `apps/worker/src/infrastructure/infrastructure.module.ts`
- `apps/worker/test/outbox.spec.ts`
- `apps/worker/test/foundation.integration.mjs`
- `apps/worker/test/worker.e2e-spec.ts` (health-only test does not attach consumers to deployment queues)
- `packages/contracts/src/index.ts`
- `packages/contracts/src/integrations.ts`
- `packages/contracts/src/realtime.ts`
- `pnpm-lock.yaml`
- `tools/simulators/mqtt-meter-simulator.ts`
- `tools/simulators/mqtt-meter-simulator.test.mjs`
- `tools/simulators/tsconfig.json`
- `tools/simulators/README.md`
- `tools/simulators/verify-infrastructure.ps1`
- `docs/superpowers/plans/2026-10-11-task7-foundation.md`
- `docs/superpowers/plans/2026-09-23-two-developer-delivery-plan.md` (completed queue/adapter/test criteria only)
- `docs/handoffs/2026-10-02-worker-adapters-realtime.md`

Tooling refreshes AGENTS.md/generated OpenAPI line endings; their semantic diff remains empty. No existing events.ts/tenant-context.ts/API client or SQL migration changed. Prisma schema is unchanged; infrastructure uses parameterized raw SQL inside the existing tenant helper.

### 4. Usage and continuation interfaces

Domain modules import public provider tokens from @hkdn/contracts or integration interfaces, import IntegrationsModule and inject tokens, never mocks/vendor SDKs. HTTP commands persist durable domain state + appendOutbox within their existing tenant transaction rather than sending notifications/payment/device commands inline.

```ts
await runInTenantTransaction(prisma, verifiedContext, async tx => {
  // Owning module performs its state transition here.
  await appendOutbox(tx, verifiedContext, 'Notice', event.payload.noticeId, event);
});
```

For worker consumers, import InfrastructureModule and inject HandlerRegistry. Register during module initialization:

```ts
registry.register('NoticePublished', 'communications.delivery', async (job, context) => {
  await owningPublicApplication.handleNotice(job.event!, context, job.idempotencyKey);
});
```

Each consumer must be idempotent using job.idempotencyKey, and external adapters receive `{ context, idempotencyKey }`. Runtime adapter composition for new worker/domain consumers is their owning module's responsibility; the generic worker does not import API domain repositories or automatically create device/payment business records.

Add a new operation consumer to the registry and submit the matching JobEnvelope to the existing integrations queue through an owning authorized application interface. Register recurring `meter.snapshot.schedule`/`notification.reminder` with InfrastructureService.registerRecurring after the consumer is registered; future facility-timezone/period-close logic belongs to Energy.

Realtime owners import RealtimeModule, inject RealtimeAudienceRegistry, register `subscriptions(VerifiedTenantContext)` and `canReceive(context,event)` adapters backed only by their public authorization interfaces. Registration returns an unregister callback. Emit with `RealtimeGateway.emitEvent(event)` after authorization/state change; set version from an actual aggregate/read-model version, not Date.now. No owner resolver means zero delivery, even for an authenticated tenant member.

Deployment config: REDIS_URL; WORKER_TENANT_IDS comma-separated UUIDs without spaces; dedicated non-bypass DATABASE_URL; INTEGRATIONS_MODE=mock explicitly for demo. Worker DB role needs schema/function privileges plus SELECT/UPDATE outbox_events and SELECT/INSERT/UPDATE integration_receipts, not broad cross-domain write privileges. Existing Compose uses bootstrap credentials: configure a dedicated role before enabling the allowlist; startup intentionally rejects a superuser. API Identity role also needs role_permissions SELECT (prior dependency). No .env/secrets were added or modified.

### 5. Dependencies added

- API/worker: bullmq5.81.5, @nestjs/bullmq11.0.5, ioredis5.11.1.
- API: @nestjs/websockets11.2.6, @nestjs/platform-socket.io11.2.6, socket.io4.8.3, mqtt5.16.0.
- API dev: socket.io-client4.8.3.
- Existing pnpm store was D:\Dev\.pnpm-store; installation with the historical D:\.pnpm-store failed without modifying/purging modules. Correct store install succeeded. Root build regenerated Prisma after ignore-scripts install.

### 6. Verification and review evidence

| Command | Final actual result |
| --- | --- |
| `pnpm lint` | PASS,9 tasks; existing OpenAPI98 warnings/0 errors. |
| `pnpm test` | PASS,9 tasks; API23 unit tests, worker11 (including Task7 adapters6/outbox8). |
| `./tools/simulators/verify-infrastructure.ps1` | PASS; created/deleted isolated PostgreSQL16 container, ran migrations0001/0002/0003 and `pnpm test:integration --force`:5 tasks,0 cached. API13 tests (RLS5, realtime6, health2); worker health2 plus foundation6. |
| `pnpm test:integration` without test DB URLs (initial attempt) | FAIL, required TEST_DATABASE_ADMIN_URL missing; subsequently resolved using isolated harness, not by skipping tests. |
| `pnpm build` | PASS,8 tasks; changed API/worker built, unchanged frontends could use cache. |
| `pnpm --filter @hkdn/worker test:foundation` | PASS,6 real Redis + forced-RLS PGlite tests; now builds API/worker before execution and is included in worker test:integration. |
| `pnpm --filter @hkdn/api test:integration -- --runInBand realtime.int-spec.ts` | PASS,6 real WebSocket/Redis tests. Identity is a server fixture here; actual JWT/session behavior remains covered by Identity/auth regression suites. |
| `node --test --test-concurrency=1 tools/simulators/mqtt-meter-simulator.test.mjs` | PASS,4 scenarios against existing Mosquitto. |
| `pnpm --filter @hkdn/api exec tsc --noEmit --project ../../tools/simulators/tsconfig.json` | PASS after configuring API Node type roots. |
| `pnpm test:auth` | PASS,27 existing auth/identity/setup regression tests. |

RED→GREEN evidence: initial mock module import failed; custom adapter registration test failed before withAdapters existed; raw Engine.IO fourth-upgrade test failed before pre-upgrade lease reservation; cross-tenant same-key receipt test failed with forced-RLS42501 before namespacing. Both review Important findings are fixed and the final root suite above ran afterward. Recurring scheduler/failure and completed-job replay were also tested against real Redis.

Fresh-context review found no Critical issue, two Important issues (fixed as above), and one minor deferred: oldest10 backoff rows can delay a ready outbox row behind them because retry eligibility is evaluated after selection. No event is marked published or discarded for this condition. Optimizing eligibility before LIMIT requires a safe legacy last_error strategy and belongs in a follow-up reliability change; no schema change was silently made.

Worker outbox/receipt behavioral tests use a PGlite infrastructure subset with real non-bypass role/RLS, not the full PostgreSQL schema. The separate PostgreSQL16 gate does run authoritative migrations/RLS tests. Do not conflate these. Simulator requires Node>=22.18; tested local runtime is Node24, not a CI run. CI/deployment owners must supply Redis/Mosquitto/test DB access for these real infrastructure suites.

Logs: C:\Users\QuangThi\AppData\Local\Temp\opencode\task7-*.log. No database URLs/passwords are printed by the isolated harness.

### 7. Remaining items / risks

- Owner-authorized facility/room, primary-payer, reporter/assignee, notice-target and permitted access-history resolvers remain absent, explicitly approved as fail-closed foundation first. Therefore full domain realtime subscription checkbox is not marked.
- Register domain consumers and durable command/payment flows before emitting their events; missing consumers currently retry then become DLQ/manual review, not successful business effects.
- Real payment/device/storage/notification vendors and production MQTTS are later work. Mock QR is non-payable, URLs are intentionally mock-only, and mock state is in memory.
- Retained domain/integration jobs and receipts need an operator-approved archival/dedup retention policy before long-running high-volume production. Do not auto-delete completed event jobs and thereby invalidate replay dedup.
- SDK implementations must sanitize exception messages before propagation; no secrets/biometric templates/banking credentials in request logs, job diagnostics or public event payloads.
- Deferred minor: retry-eligible outbox selection behind backoff cohorts, as noted above. Prior Identity-only minor findings remain historical and were not modified under the renewed prohibition on domain edits.

### 8. Next developer/agent

1. Read this current section and preserve prior Identity work. No commit/push exists from this session.
2. Configure least-privilege runtime DB role + deployment allowlist before starting real polling; configure explicit mock demo mode or all five custom adapters.
3. Implement owner public resource-audience interfaces/resolvers in the separately authorized domain tasks. Do not replace default deny with tenant-wide broadcasts or read their tables from realtime.
4. Register idempotent domain handlers, verify event envelope convention and durable device/payment records, then exercise vertical flows.
5. For fast changes run targeted Jest tests; for release use root lint/test/build and isolated integration harness. The forced full integration took about30s because it recompiles API/worker and exercises actual services. Avoid rerunning it after docs-only edits.
6. Only mark the remaining realtime criterion after actual owner scopes are implemented/tested; commit checkbox stays unchecked until explicitly requested.

---

## Historical prerequisite record (before Task7 resumed)

## 1. Status and sources

Updated 2026-10-11 on dev-thi. **Task 7 is not complete.** User requested implementation of Developer A's public interface first after the security preflight identified missing auth/RBAC exports. No commit or push.

Implemented only public Identity authentication and tenant-permission resolution. Sources: `docs/CONTEXT.md`; delivery plan Tasks 4/7; design 01 (ADR-007), 02 (module boundaries), 03 (stack), 05 (security/correlation), 07 sections 3/4/8; database README, initial schema and existing migration 0003; shared contracts; database helper; Task 2/3 handoffs; existing AuthService, createApp and identity discovery implementation.

## 2. Technical decisions

- `IdentityAccess` is an abstract NestJS injection token. Consumers import `apps/api/src/modules/identity/index.ts`, not implementation services or Identity repositories.
- `IdentityModule.register(auth)` is registered once in createApp. It is global so modules imported by BaseAppModule can inject the public interface without constructing a second AuthService. Existing controller injection via AUTH remains compatible; new domain code uses IdentityAccess, not AUTH.
- JWT signature/issuer/audience/expiry, canonical user status and session-family revocation remain delegated to existing AuthService.me. No JWT implementation, secret selection or auth HTTP contract was changed.
- Authentication exposes only canonical userId and active membership tenant IDs. Discovery is not a facility/room grant and does not itself verify tenant availability or contact verification; resolveTenantContext does those checks.
- Tenant resolution reauthenticates every call, rejects missing/malformed/foreign/inactive requested tenant before a tenant transaction, then re-reads active membership, active canonical user, verified email or phone, and trial/active tenant. Suspended/closed tenant fails closed.
- Actual permissions come only from role_permissions. Empty configuration grants nothing; all server-supplied requiredPermissionCodes must be present.
- Existing migration 0003 membership self-discovery is reused only through AuthService.me. No RLS policy is changed or added. The existing pg transaction abstraction uses parameterized transaction-local set_config, equivalent to the Prisma helper's RLS setting. After the transaction, callers use runInTenantTransaction with the returned context for their own tenant-owned operations.
- Context and permission arrays are frozen. They are request-scoped snapshots, not indefinitely valid capabilities: a long-lived realtime connection must revalidate and consult resource audience scopes before delivery.
- Correlation IDs accept 1–128 ASCII alphanumeric/dot/underscore/hyphen characters, starting alphanumeric; invalid/missing input is replaced with a UUID. The returned value is propagated by the caller; no global HTTP middleware or outbox producer is implemented in this prerequisite.
- Queue names, retry policy, provider adapters and realtime transport are **not implemented or decided in this prerequisite**.

## 3. Files created/changed

- `apps/api/src/modules/identity/identity-access.ts` — public token/request/result types.
- `apps/api/src/modules/identity/identity-access.service.ts` — auth delegation and fresh tenant RBAC query.
- `apps/api/src/modules/identity/identity.module.ts` — bootstrap registration and public DI export.
- `apps/api/src/modules/identity/index.ts` — public barrel.
- `apps/api/src/app.ts` — register the existing AuthService through IdentityModule.
- `apps/api/package.json` — Jest discovers tests under test/identity alongside src unit tests; dedicated PGlite integration script.
- `apps/api/test/identity/identity-access.spec.ts` — 14 unit tests.
- `apps/api/test/identity/identity-access.integration.mjs` — 6 real AuthService/JWT/session/RLS PGlite tests.
- `docs/superpowers/plans/2026-10-11-identity-public-interface.md` — scoped plan and execution record.
- `docs/handoffs/2026-10-02-worker-adapters-realtime.md` — this partial handoff.

Root gates automatically regenerated OpenAPI output and refreshed the managed AGENTS.md block. `git diff --ignore-space-at-eol` for those files is empty; no semantic change to either is part of this work.

## 4. Consumer usage

```ts
import { Inject, Injectable } from '@nestjs/common';
import { IdentityAccess } from '../identity';

@Injectable()
export class ExampleApplicationService {
  constructor(@Inject(IdentityAccess) private readonly identity: IdentityAccess) {}

  async authorize(token: string, requestedTenantId: string, correlationId?: string) {
    return this.identity.resolveTenantContext({
      accessToken: token,
      requestedTenantId,
      correlationId,
      requiredPermissionCodes: ['billing.invoice.read'],
    });
  }
}
```

Use the resulting VerifiedTenantContext with runInTenantTransaction for the consumer's own repository. Do not turn tenant membership or billing permission into access to arbitrary resident invoices. Resource-specific authorization is still required. Do not accept client-supplied permission requirements as the server policy.

For realtime, authenticate the access token at connection/upgrade, resolve verified tenant permission context, then ask Facilities/Contracts and event-owning public audience services for authorized subscriptions. Do not implement subscriptions by reading their tables inside Identity or realtime, and do not allow arbitrary client room selection.

Adapter injection, realtime emit API and registering queue processors have no implementation yet, so there is no usage API to document for those parts.

## 5. Dependencies

No NPM dependency added; lockfile unchanged. Uses existing NestJS, pg, contracts/database packages, Jest and PGlite regression harness.

## 6. Verification actually run

| Command | Actual result |
| --- | --- |
| `pnpm --filter @hkdn/api test -- --runInBand identity-access.spec.ts` before implementation | RED: public module import missing. |
| Same command with genuine sibling DI test before global export | RED: ConsumerModule cannot resolve IdentityAccess (13 pass, 1 fail). |
| Same command after implementation/global export | PASS: 14/14. |
| `pnpm --filter @hkdn/api test:identity-access` | PASS: Nest build plus 6/6 PGlite integration tests. |
| `pnpm lint` | PASS: 9 Turbo tasks, with existing 98 OpenAPI warnings (0 errors). |
| `pnpm test` | PASS: 9 Turbo tasks; API 17/17 including new unit tests. |
| `pnpm test:integration` | FAIL: existing PostgreSQL RLS suite requires TEST_DATABASE_ADMIN_URL; neither test DB URL is configured. API health 2 tests and worker health 2 tests passed. |
| `pnpm build` | PASS: 8 Turbo tasks including API and frontend builds. |
| `pnpm test:auth` | PASS: 27/27 existing auth/identity/setup regression tests. |

Root Turbo reused cache for unchanged packages; changed API unit/lint/build tasks executed. PGlite suite exercises real JWTs, live sessions, non-superuser/NOBYPASSRLS role and transaction-local RLS context; it is **not** a PostgreSQL 16 service verification. It uses the existing Identity schema subset fixture with role_permissions added in memory; it does not run all authoritative migrations.

Local root gate logs: `C:\Users\QuangThi\AppData\Local\Temp\opencode\identity-public-{test,integration,build,auth-regression}.log`.

## 7. Remaining work / dependencies

- Provision isolated PostgreSQL 16 test DB and non-owner/NOBYPASSRLS role, export both test database URLs, run authoritative migrations and root test:integration. Do not use production/application DB for fixture setup.
- Review existing migration 0003 discovery exception with security/schema owners if not already approved; this change neither expands nor rewrites it.
- Facilities/Contracts public interfaces must provide facility/room/active-contract scopes. Identity alone does not resolve the invoice-primary-payer, ticket reporter/assignee, targeted notice or access-history audience.
- A controlled worker service-context/tenant enumeration authority is still needed. User IdentityAccess must not be repurposed as a global worker tenant grant or paired with BYPASSRLS.
- Implement BullMQ/outbox, adapters, gateway, simulators and required Task 7 tests after those boundaries are agreed. Delivery-plan Task 7 remains unchecked.
- Do not claim HTTP → outbox → queue → worker correlation propagation has been verified: only public Identity correlation preservation/replacement is covered here.
- The auth process runtime role needs SELECT on role_permissions in addition to existing Identity reads. No grants or runtime DB configuration were changed automatically.
- Fresh-context read-only review found no Critical/Important issues in the prerequisite scope. Two minor items deferred: normalize uppercase UUID headers before exact membership comparison (currently canonical lowercase IDs are required); add deterministic integration coverage for membership revocation between discovery and the fresh tenant transaction, rather than only revocation before resolution. No second JWT or authorization implementation was introduced to address these.

## 8. Continuation

1. Review the new public Identity contract and use the exported abstract token in realtime, not AUTH or AuthService imports.
2. Run `pnpm --filter @hkdn/api test:identity-access` for self-contained integration verification; this script builds API and expects shared packages already built (root gates supply them).
3. Run PostgreSQL gates with dedicated test URLs and authoritative migrations.
4. Obtain/implement owner-approved resource-scope and worker service-context interfaces, then resume Task 7's original preflight.
5. Only mark Task 7 delivery criteria after its complete implementation and required tests pass. This prerequisite does not complete Task 4 or Task 7.
