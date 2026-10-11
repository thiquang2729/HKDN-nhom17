# Task 7 foundation execution plan

Use executing-plans inline; do not commit/push. Authority: original delivery plan Task7 and its specified design/schema/contracts.

## Approved boundaries

- User approved WORKER_TENANT_IDS deployment allowlist: poll tenant by tenant with RLS, no BYPASSRLS/client tenant authority.
- User approved realtime foundation first: owner audience resolvers are injected server-side; absent resolvers deny delivery/subscription. No domain tables queried here.
- Existing uncommitted Identity work is preserved. No domain edits, migrations, business endpoints or existing event changes.

## Units and verification

1. Shared additive provider/realtime contracts, five injectable mocks, fault injection/idempotency and signature fixtures; API unit tests.
2. Worker allowlist, BullMQ queues/backoff/retention, transaction outbox polling and terminal failure reconciliation; worker unit tests plus real Redis integration.
3. Socket.IO transport allowRequest authenticates before Engine.IO handshake; server audience registry revalidates Identity on delivery; distributed connection leases capped at3/user; unauthorized/scope tests.
4. Configurable MQTT meter simulator and biometric/payment fixtures; telemetry identity/schema validation belongs to later domain ingestion.
5. Correlation HTTP-header capture → transactional outbox envelope → retained queue job → worker handler test. Root lint/test/integration/build, existing auth regressions, fresh review and updated handoff.

## Ledger

- Preflight: source documents reviewed; worker/realtime authority questions resolved explicitly by user; database test URLs still unconfigured.
- No checklist marked until the corresponding scoped foundation implementation and tests actually pass.
- User authority rulings: deployment allowlist explicitly approved; realtime foundation-first/default-deny explicitly approved after explanation. Cost if mistaken: users would have no realtime events until owner resolvers exist; this is intentional, not tenant-wide fallback authorization.
- Ruling: full DomainEvent envelope is persisted in existing payload for correlation without schema changes; cost if producers write bare payload: decoder fails visibly and events enter terminal publish review after retry. Producers must use appendOutbox.
- Verification: root lint/test/build PASS; initial root integration failed missing DB URLs, final isolated PostgreSQL16 `pnpm test:integration --force` PASS (0 cached). Task7 adapter6/outbox8/realtime6/worker integration6/MQTT4 tests PASS; existing auth regressions27 PASS.
- Final review fixed raw-upgrade connection-cap bypass — deterministic raw Engine.IO test RED→GREEN, realtime6/6 green and final root suite green.
- Final review fixed cross-tenant receipt-key collision — forced-RLS same-key two-tenant test RED→GREEN, worker integration6/6 green and final root suite green.
- Final: minor (deferred): ten older rows inside publication backoff can delay a later ready event; retry eligibility should eventually be applied before batch LIMIT without changing schema/legacy error text unsafely.
- Handoff updated with full file list, dependencies, exact test/service distinctions and continuation. Full business resource realtime scopes and commit remain unchecked.
