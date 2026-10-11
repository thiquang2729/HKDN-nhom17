# API Architecture and Contract — HKDN

**Status:** Proposed baseline for implementation  
**Date:** 2026-09-22  
**Machine-readable contract:** [`../api/openapi.yaml`](../api/openapi.yaml)  
**Applies to:** NestJS modular monolith API, worker, Next.js management portal and resident portal

## 1. Scope and principles

This document turns the approved SRS, bounded contexts, and PostgreSQL design into the external HTTP and realtime contract. It does **not** permit a client to bypass module boundaries, RLS, or business state transitions.

- **Style:** JSON REST over HTTPS, OpenAPI 3.1, `camelCase` JSON properties and lowercase, plural URI nouns.
- **Versions:** all client and partner HTTP endpoints are under `/api/v1`; platform administration is separately exposed under `/platform/v1`.
- **Identifiers:** externally visible entity IDs are UUIDs. All money is an integer VND amount; meter values are decimal strings/numbers with at most three fractional digits.
- **Timestamps:** RFC 3339 `date-time` in UTC. A date-only business field uses `YYYY-MM-DD`; the facility IANA time zone determines billing schedules.
- **State changes:** use a transition subresource rather than a boolean field or an arbitrary update. For example, `POST /contracts/{id}/activations` and `POST /tickets/{id}/transitions`.
- **Immutability:** issued invoice lines, snapshots, payments, integration receipts and audit events are never altered by `PATCH`. Corrections are modeled by a permitted compensating record or controlled transition.
- **Asynchronous work:** requests that enqueue freeze, invoice, delivery or device work return `202 Accepted` plus a job/batch representation. Clients poll the represented resource or receive a realtime event.

## 2. API topology

```mermaid
flowchart LR
  Admin[Management portal] -->|HTTPS + JWT| Api[NestJS API /api/v1]
  Resident[Resident portal] -->|HTTPS + JWT| Api
  Platform[Platform console] -->|HTTPS + JWT| PlatformApi[/platform/v1]
  Provider[Payment provider] -->|signed HTTPS| Webhook[/api/v1/webhooks/payments/{provider}]
  Device[Meter / biometric adapter] -->|MQTTS or adapter| Worker[API/worker]
  Api --> Modules[Bounded-context application services]
  Worker --> Modules
  Modules --> Pg[(PostgreSQL + RLS)]
  Modules --> Queue[Redis / BullMQ]
  Modules --> R2[S3-compatible object storage]
  Queue --> Worker
```

The HTTP API is a single deployment surface of the modular monolith, not a façade that exposes repositories. Controllers call only the public application command/query interfaces of their owning module. Cross-module effects are placed in the transactional outbox and are handled by workers.

## 3. Authentication, active tenant and authorization

### 3.1 Account lifecycle

1. A person self-registers with email or phone and a password at `POST /api/v1/auth/registrations`, then completes a one-time contact-verification challenge.
2. Registration creates only a **platform user account**. It creates no tenant membership, resident profile, role or data access.
3. A manager who already knows the person's verified contact details manually binds that account while creating a resident or staff membership. The API must use a privacy-preserving bind command: it accepts the verified contact/address, makes no cross-tenant lookup response available, and writes an audit event whether the binding succeeds or is denied.
4. The account must verify its contact method before a tenant membership becomes active. An unbound account can authenticate but receives no tenant-scoped access token.

This flow deliberately prevents a public registration request or a client-supplied `tenantId` from joining a tenant. Tenant staff create a staff membership through `POST /tenant-memberships` using an exact verified contact; the response does not disclose whether any other account exists. Resident binding is part of `POST /residents`.

### 3.2 Token and active-tenant contract

- `POST /auth/sessions` issues a short-lived access JWT (recommended 15 minutes) and a rotating refresh session (recommended 30 days; revocable). Web clients receive the refresh token as `Secure`, `HttpOnly`, `SameSite=Lax` cookie; a native client stores it only in OS secure storage.
- Every protected tenant endpoint requires `Authorization: Bearer <access-token>` and `X-Tenant-Id: <uuid>`.
- `X-Tenant-Id` is a **requested active context**, never a source of authority. The guard verifies an active membership in the token/session, resolves effective permissions, and then starts the database transaction with `app.current_tenant_id` set to that verified value. Missing, malformed or unauthorized contexts are rejected before a query runs.
- The tenant ID is never accepted in a JSON request body for a tenant-owned resource.
- `/platform/v1` requires `platform_admin` and uses a separately controlled platform-administration data flow; it is not authorized merely by presenting an arbitrary tenant header.

### 3.3 Fixed MVP roles

| Role | Main capability groups |
|---|---|
| `platform_admin` | Provision tenants and platform-supervised memberships only. |
| `landlord` | Full tenant configuration, finance, reports, membership and sensitive export authority. |
| `manager` | Facility, room, resident, contract, maintenance, notice and delegated billing operations. |
| `accountant` | Billing, payment reconciliation, ledger and debt operations. |
| `technician` | Assigned tickets, maintenance, energy and device-alert viewing. |
| `security` | Access logs, security alerts and device-command status viewing/acknowledgement. |
| `resident` | Only own active-contract data, own invoices, notices, energy, tickets and permitted co-resident access history. |

Implementation uses granular permission codes (for example `billing.invoice.issue`, `payment.reconcile.manual`, `residency.export`, `file.read.restricted`) instead of controller checks for role names. The role-to-permission matrix is seed configuration; tenants cannot define custom roles in v1. Facility-scoped staff assignments further restrict applicable facility resources.

## 4. Request, response and concurrency conventions

### 4.1 Envelopes and pagination

Successful single-resource responses are `{ "data": { ... } }`; collection responses are:

```json
{
  "data": [{ "id": "7cce3af8-4f86-448d-9ee5-c84d1bbb6771" }],
  "page": { "nextCursor": "opaque-value", "hasMore": true }
}
```

Every collection endpoint supports `limit` (default 20, maximum 100) and opaque `cursor`; domain filters are listed in OpenAPI. Sort order is deterministic and includes an ID tie-breaker. Offset pagination is not exposed.

### 4.2 Commands and idempotency

- Every externally retriable write (`POST`, sensitive transition, upload completion) accepts `Idempotency-Key` (a client-generated UUID). It is required for payment/manual-finance commands and recommended elsewhere.
- The key is unique per authenticated actor + route + tenant and is retained at least 24 hours. A retry with an identical body returns the original outcome; the same key with another body returns `409 idempotency-key-reused`.
- A representation carrying mutable financial or workflow state exposes an `etag`. A transition or manual reconciliation uses `If-Match`; stale state returns `412 precondition-failed` rather than risking duplicate payment or an invalid workflow change.
- Payment allocation locks/serializes by invoice. A concurrent webhook safely re-evaluates the outstanding amount after the manual transaction commits.

### 4.3 Errors

All errors use `Content-Type: application/problem+json` and RFC 7807 compatible fields, augmented with a stable `code`, server `requestId`, and field errors for validation.

```json
{
  "type": "https://api.hkdn.example/problems/invoice-state-conflict",
  "title": "Invoice state conflict",
  "status": 412,
  "detail": "Invoice INV-202609-001 was reconciled while this form was open.",
  "code": "invoice-state-conflict",
  "requestId": "3c0f6c83-f2a1-4f31-9879-064f7c28eab5",
  "errors": []
}
```

| HTTP | Problem code examples | Meaning |
|---|---|---|
| 400 | `invalid-query`, `invalid-webhook-payload` | Syntax or malformed request. |
| 401 | `authentication-required`, `invalid-token` | No usable identity. |
| 403 | `tenant-access-denied`, `permission-denied`, `resident-scope-denied` | Authenticated but not allowed. |
| 404 | `resource-not-found` | Not visible in the active tenant; do not reveal cross-tenant existence. |
| 409 | `room-unavailable`, `duplicate-provider-event`, `invalid-state-transition`, `idempotency-key-reused` | Conflict with durable state. |
| 412 | `precondition-failed`, `invoice-state-conflict` | ETag / optimistic concurrency failed. |
| 422 | `validation-failed`, `deposit-not-satisfied`, `meter-evidence-required` | Semantically invalid command. |
| 429 | `rate-limit-exceeded` | Caller must honor `Retry-After`. |
| 500/503 | `internal-error`, `dependency-unavailable` | No sensitive implementation detail in `detail`. |

Each response also includes `X-Request-Id`; incoming `X-Correlation-Id` is validated or replaced and propagates to audit, outbox and structured logs.

## 5. Resource model

```mermaid
erDiagram
  TENANT ||--o{ FACILITY : owns
  FACILITY ||--o{ ROOM : contains
  ROOM ||--o{ RESERVATION : has
  ROOM ||--o{ CONTRACT : leased_by
  CONTRACT ||--o{ CONTRACT_PARTICIPANT : contains
  RESIDENT ||--o{ CONTRACT_PARTICIPANT : participates
  ROOM ||--o{ METER : has
  METER ||--o{ METER_SNAPSHOT : freezes
  FACILITY ||--o{ BILLING_PERIOD : closes
  BILLING_PERIOD ||--o{ INVOICE : produces
  CONTRACT ||--o{ INVOICE : receives
  INVOICE ||--o{ PAYMENT : reconciled_by
  ROOM ||--o{ TICKET : reports
  TICKET ||--o{ TICKET_COST : incurs
  NOTICE ||--o{ NOTICE_TARGET : addresses
```

`RoomOperationalStatus` (`available`, `maintenance`, `inactive`) is a physical master-data value. Matrix states (`vacant`, `reserved`, `occupied`, `expiring`, `maintenance`) are a read model calculated from operational status, reservations and contracts; no endpoint writes a matrix color/state directly.

## 6. HTTP resource catalogue

The following table is the human-readable map; exact parameters, schemas and response status codes are in OpenAPI.

| Context | Endpoint families | Primary users | Notes |
|---|---|---|---|
| Identity | `auth/registrations`, `auth/contact-verification-challenges`, `auth/contact-verifications`, `auth/sessions`, `auth/token`, `me`, `me/tenant-memberships`, `tenant-memberships` | all / landlord | Registration has no tenant context. |
| Platform | `/platform/v1/tenants`, `/platform/v1/tenants/{id}/memberships` | platform admin | Internal, separate from tenant API. |
| Facilities | `facilities`, `floors`, `rooms`, `rooms/{id}/matrix-summary`, `rooms/{id}/assets`, `meters`, `payment-accounts`, `tariff-plans`, `service-catalogs` | landlord, manager | Matrix endpoint is a derived read model. |
| Residents/contracts | `residents`, `residents/{id}/identity-documents`, `residents/{id}/vehicles`, `reservations`, `reservation-payments`, `contracts`, `contract-participants`, `handovers`, `move-out-settlements` | landlord, manager | Activation/termination/settlement are commands, not ordinary PATCH. |
| Files | `files` multipart upload, `files/{id}`, `files/{id}/download-url` | authorized users | Backend streams to object storage, scans/verifies then exposes only an authorized short-lived download URL. |
| Energy | `meters`, `meter-readings`, `meter-snapshots`, `energy-alerts`, `resident/energy` | manager, technician, resident | Manual readings require file IDs; freeze requests are asynchronous. |
| Billing | `billing-periods`, `invoice-batches`, `invoices`, `invoices/{id}/payment-qr`, `payments`, `payment-exceptions`, `cash-ledger-entries`, `debts` | landlord, manager, accountant, resident | Invoice void is allowed only with zero allocated payment. |
| Access control | `access-devices`, `access-credentials`, `access-entitlements`, `device-commands`, `access-events`, `security-alerts` | manager, security, technician | No raw biometric template API. |
| Maintenance | `ticket-categories`, `tickets`, `tickets/{id}/transitions`, `tickets/{id}/acceptances`, `tickets/{id}/costs`, `maintenance-plans`, `maintenance-executions` | resident, manager, technician | Ticket state is append-only work-log backed. |
| Communications | `notices`, `notices/{id}/publication`, `resident/notices`, `notification-preferences` | manager, resident | Publication is asynchronous delivery. |
| Reporting/compliance | `dashboards/facilities`, `audit-events`, `residency-exports` | landlord, manager | Export is an auditable async job and returns a restricted file. |
| Partner ingress | `webhooks/payments/{provider}` | payment provider | Provider signature only; not JWT. |

## 7. Important command flows

### 7.1 Reservation to active contract

1. Manager creates a resident (binding an already registered and verified account) and `POST /reservations`.
2. `POST /reservations/{id}/payments` records the booking deposit with evidence if needed; `POST /reservations/{id}/confirmations` atomically locks the room.
3. Manager creates the contract, participants, charges/services and check-in handover.
4. `POST /contracts/{id}/activations` verifies participants, deposit and dates, then activates the contract, converts the reservation and emits `ContractActivated`.
5. Access Control consumes the event, creates entitlements/device commands, and reports an eventual state. A reservation alone never grants access.

### 7.2 Billing and payment

1. A manager starts `POST /billing-periods/{id}/invoice-batches`; API returns `202` and a batch ID after preflight classification.
2. The worker only issues invoices whose required snapshots/readings exist; pending rooms remain visible in batch exceptions.
3. Resident obtains an issued invoice and its dynamic QR from `GET /resident/invoices/{id}/payment-qr`.
4. A payment provider calls the signed webhook. The ingress validates signature/timestamp, saves a deduplicated receipt, and enqueues reconciliation.
5. Reconciliation serializes the invoice, creates the independent payment/allocation/cash-ledger records, records excess as `payment-exception`, writes the outbox event and notifies clients.

### 7.3 Move-out settlement

1. Manager creates/opens `move-out-settlements` for a contract.
2. `POST /contracts/{id}/meter-freezes` requests a `move_out` freeze. Offline/failure returns a pending snapshot and requires a manual reading with a meter image.
3. Manager records check-out handover and damages. The calculation command applies the approved proration rule and returns the immutable proposed settlement breakdown.
4. `POST /move-out-settlements/{id}/confirmations` finalizes it with `If-Match`, terminates the contract and emits `ContractTerminated`; high-priority access revocations are queued.

## 8. Realtime contract

WebSocket endpoint: `wss://api.<domain>/api/v1/realtime`. It authenticates the access token during the upgrade and derives authorized tenant/facility/room subscriptions server-side. A client cannot subscribe by arbitrary `tenantId` or resident ID.

| Event | Authorized audience | Minimum payload |
|---|---|---|
| `room.matrix.updated` | tenant staff with facility scope | `roomId`, `facilityId`, derived `matrixStatus`, `occurredAt` |
| `energy.telemetry.updated` | owner/resident of the room; authorized staff | `meterId`, `roomId`, `powerW`, `observedAt` |
| `energy.alert.opened` | technicians/authorized staff | `alertId`, `roomId`, `type`, `severity` |
| `invoice.updated` | primary payer; billing staff | `invoiceId`, `status`, `paidVnd`, `outstandingVnd` |
| `ticket.updated` | reporter, assignee, facility managers | `ticketId`, `status`, `updatedAt` |
| `notice.published` | targeted resident/staff users | `noticeId`, `importance`, `publishedAt` |
| `access.event.recorded` / `security.alert.opened` | security/authorized staff; resident gets own permitted history only | ID, result/type, time |

Delivery is best effort. Each event contains `eventId`, `occurredAt`, `correlationId`, and a monotonic version where relevant; REST remains the recovery source after reconnect.

## 9. Partner and upload boundaries

### Payment webhook

`POST /api/v1/webhooks/payments/{provider}` accepts only the provider-specific payload and signature headers. The raw endpoint does not expose invoice IDs in its URL. It returns a safe 2xx for an already received valid event, preserving idempotency. Invalid signatures receive `401` and are safely audited; payload logging is sanitized.

### Files through backend

`POST /api/v1/files` is `multipart/form-data`; it checks permission, MIME allowlist, file-size limit and sensitivity before streaming to R2. The API calculates/validates SHA-256, virus-scans before `uploadState=available`, and returns only a file UUID. Linking a file to a resident identity document, manual meter reading, ticket, payment, notice or handover is a separate domain command that rechecks ownership and purpose. `GET /files/{id}/download-url` performs authorization and returns a short-lived presigned URL; it never exposes a permanent object URL.

## 10. Rate limits, observability and evolution

| Surface | Baseline limit | Additional control |
|---|---:|---|
| Login/registration | 5 requests/minute/IP and contact | Exponential backoff; no account enumeration. |
| Normal authenticated API | 120 requests/minute/user/tenant | Return standard rate-limit headers. |
| Multipart file upload | 20/hour/user; per-route size/MIME policy | Streaming, malware scan and quota. |
| Payment webhook | provider-specific allowlist | Signature, timestamp window, idempotency and queue isolation. |
| Realtime connections | 3/user | Server-derived subscriptions and heartbeat. |

The API keeps `/v1` backward compatible: new optional fields/endpoints are non-breaking; removals, semantic changes, newly required fields or enum removals require `/v2`. A deprecated endpoint returns `Deprecation: true`, a `Sunset` date at least 90 days ahead and migration guidance in the changelog. OpenAPI is versioned with the deployed code and linted in CI.

## 11. Traceability

| Requirement area | API families |
|---|---|
| FR.00 | Matrix, facilities, reservations, contracts, handovers, settlements |
| FR.01 / FR.04 | Meters, snapshots, manual readings, alerts and resident energy |
| FR.02 | Billing periods/batches, invoices/QR, payments, debt and webhook |
| FR.03 | Devices, credentials, entitlements, commands, access events/alerts |
| FR.05 | Tickets, transitions, costs, maintenance plans/executions |
| FR.06 | Notices, publication, resident feed/preferences |
| FR.07 | Facility dashboard |
| FR.08 | Audited residency-export jobs |
| NFR.01 / NFR.05 | Verified tenant header, RLS transaction context, permission guard, audit/correlation IDs |
| NFR.02 / NFR.04 | Async batches, webhook receipt/idempotency, worker events and realtime recovery |
| NFR.03 | Scoped files, restricted download URLs, no raw biometric-template API and audit |

## 12. Items deferred from the public contract

- The final provider-specific payment payload/signature schemas await `PaymentProvider` selection. The generic webhook route is intentionally adapter-owned.
- Meter and biometric vendor commands remain behind `MeterProvider` and `BiometricProvider`; only domain resources and durable command status are public.
- The exact government Excel layout is configurable/versioned at export generation time; the API creates an auditable export job rather than promising a fixed, unconfirmed file schema.
- The SRS index marks `FR.08.1.1` as Must Have while its individual file marks it Should Have. This API supports it; product planning should reconcile the priority before release planning.

## 13. Required implementation additions

The existing initial migration has user verification timestamps but no durable, hashed contact-verification challenge. Before implementing self-registration, add an Identity & Access migration for single-use, rate-limited, expiring verification challenges (and their audit trail); never persist a plaintext code. It must support both email and phone channels and must not disclose whether a contact belongs to an existing account. This is an implementation prerequisite, not a public client-controlled tenant join mechanism.
