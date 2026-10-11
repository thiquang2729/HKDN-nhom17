# Handoff — Database RLS test harness

## Scope completed

Task 2 (Developer A): SQL-first migration orchestration, tenant transaction boundary, PostgreSQL RLS integration coverage, fixtures, and durable contact-verification storage.

Sources used:

- `docs/superpowers/plans/2026-09-23-two-developer-delivery-plan.md` (Task 2)
- `.spec/design/01-architecture-decisions.md` (ADR-007)
- `.spec/design/02-bounded-contexts.md`
- `.spec/design/03-technology-stack.md`
- `.spec/design/07-api-architecture.md` sections 3, 4, and 13
- `database/README.md`, `database/migrations/0001_initial.sql`, and `.spec/api/openapi.yaml`

## Technical decisions

- `packages/database/src/migration-runner.ts` applies ordered `database/migrations/*.sql`, records filenames in `schema_migrations`, and serializes concurrent runners with a PostgreSQL advisory lock. It requires `DATABASE_URL`; it does not create roles or grant runtime permissions.
- `runInTenantTransaction` rejects missing/malformed tenant UUIDs and uses parameterized `set_config('app.current_tenant_id', ..., true)` inside Prisma's interactive transaction.
- `requireRequestedTenantContext` is the guard-facing database boundary. It validates the requested `X-Tenant-Id` against an already server-verified context before a transaction/callback can start. Identity Task 4 must call it only after membership/RBAC resolution.
- Contact verification is platform Identity data, not tenant-owned: registration happens before a membership exists. `0002` intentionally does not add tenant RLS. It stores contact for delivery/matching, **only a verification-code hash**, expiration, used timestamp, failed attempt count/max attempts, and a durable audit trail. Rate-limit decisions are supported by the audit history; Task 4 implements the policy/window.
- The Prisma schema maps this new physical model. SQL remains authoritative for RLS, triggers, partitioning, and constraints.

## Files changed

- `packages/database/package.json`
- `packages/database/prisma/schema.prisma`
- `packages/database/src/index.ts`
- `packages/database/src/migration-runner.ts`
- `packages/database/src/tenant-transaction.ts`
- `database/migrations/0002_contact_verification_challenge.sql`
- `apps/api/package.json`
- `apps/api/tsconfig.json`
- `apps/api/test/jest-integration.json`
- `apps/api/test/fixtures/database.ts`
- `apps/api/test/fixtures/tenant-fixture.ts`
- `apps/api/test/rls/tenant-isolation.int-spec.ts`
- `turbo.json` (forwards the two test-only DB URLs to Turbo child tasks)

## Migration / API / event changes

- New migration: `0002_contact_verification_challenge.sql`.
- New platform tables: `contact_verification_challenges` and `contact_verification_challenge_audit_events`; new enums for channel and audit action.
- No HTTP endpoints, domain events, or public OpenAPI contracts were added/changed.

## Verification performed

On a clean local PostgreSQL 16 Docker database (`hkdn_test`):

1. Ran `DATABASE_URL=<test-admin-url> pnpm --filter @hkdn/database migrate:deploy` — **PASS**; applied `0001_initial.sql` then `0002_contact_verification_challenge.sql`.
2. Catalog verification — **PASS**: 78 public tables, 69 RLS policies, 32 triggers; `facilities` reports `relrowsecurity=true` and `relforcerowsecurity=true`; `PUBLIC` has no `SELECT` on `facilities`.
3. Ran `TEST_DATABASE_ADMIN_URL=<admin-url> TEST_DATABASE_URL=<NOBYPASSRLS-app-url> pnpm --filter @hkdn/api test:integration` — **PASS** (5 tests). RLS test proves A cannot read B, absent context returns no tenant rows, and an unauthorized requested tenant is rejected before a DB callback.
4. Ran `pnpm test` — **PASS**.
5. Ran `pnpm lint` — **PASS** after replacing interactive `next lint` with ESLint flat-config compatibility files.
6. Ran root `pnpm test:integration` with both test DB variables — **PASS** after enabling Worker TypeScript ESM interop for Supertest.
7. Ran `pnpm build` — **PASS** after making Admin `/login` a Client Component because it owns a submit event handler.

## Remaining work and dependencies

- Identity Task 4 must hash codes with a slow password/KDF hash, normalize contact input consistently, choose the audit-window/rate-limit policy, atomically increment attempts/use challenges, and write audit rows. Never return account-existence information.
- Deployment/CI must provide separate `TEST_DATABASE_ADMIN_URL` and `TEST_DATABASE_URL`; the latter must be a non-owner, `NOBYPASSRLS` application role with explicit least-privilege grants. Do not use the migration owner/superuser for RLS assertions.
- Turborepo reports a non-blocking warning that Worker build outputs do not match `turbo.json` output patterns; align the pattern in a future build-tooling task.

## Next-agent continuation

1. Start PostgreSQL 16 and create an empty test DB plus a `NOBYPASSRLS` role; grant only needed schemas/tables/sequences/function permissions.
2. Run the migration runner using the admin test URL.
3. Export the two test DB URLs and run `pnpm --filter @hkdn/api test:integration` for the RLS suite.
4. In Identity Task 4, consume the Prisma challenge/audit models through the Identity module only; retain transactionality and non-enumeration behavior.
