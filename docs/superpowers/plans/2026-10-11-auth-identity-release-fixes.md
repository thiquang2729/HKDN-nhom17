# Auth Identity Release Fixes Implementation Plan

> **Execution selected by the user:** Subagent implementation with an independent reviewer; coordinator runs release checks and controls commits/promotion. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve release blockers before committing and promoting the merged workspace to main.

**Architecture:** Keep OTP, mail and session storage in `hkdn_auth`, but make `public.users` authoritative for identity, password and account status. Link legacy auth users to business users with a unique foreign key; load memberships only for the authenticated business user. Never assign tenant access during public registration.

**Tech Stack:** pnpm 11.5.1, NestJS, PostgreSQL 16, Prisma 6, PGlite, Node test runner, Jest, Docker Compose.

**Spec:** `.spec/api/openapi.yaml` (`UserEnvelope`, `/me/tenant-memberships`), `database/migrations/0001_initial.sql`, and `docs/handoffs/2026-10-11-auth-merge.md`.

## Global Constraints

- Preserve the existing PostgreSQL volume and both schemas; do not delete users, sessions or business records.
- Preserve existing `public.users.password_hash`, account status, IDs and tenant memberships when emails overlap.
- `UserEnvelope.memberships` entries contain `tenantId`, `role` and `status`.
- Registration alone grants no tenant membership or privileged role.
- Local credentials remain ignored in `.env` / `.env.docker.local`; never include them in commits.
- Commit only after checks pass; update main using a normal merge/fast-forward and push, never force-push.

## Review Focus

1. Same email in both schemas: retain business credentials and revoke conflicting legacy sessions.
2. Suspended/disabled users: deny login, refresh and existing access tokens.
3. Memberships belonging to another user: never expose them through `/me`.
4. Repeated migrations: do not duplicate identities or reset passwords/status.
5. Newly registered users: verified identity exists in public, but membership list remains empty until assigned.

---

### Task 1: Diagnose and eliminate the lint blocker

**Files:** `packages/database/prisma/schema.prisma`, `packages/database/src/tenant-transaction.ts`, `apps/api/test/rls/tenant-isolation.int-spec.ts` (inspect; no source changes needed).

**Interfaces:** Prisma's generated `TransactionClient` supplies typed `facility.findMany`; `runInTenantTransaction<T>` returns the inferred result.

- [x] Reproduce: `pnpm --filter @hkdn/api lint` reports `facilities` as `unknown`.
- [x] Rebuild dependencies and regenerate the actual Prisma model:

```sh
pnpm --filter "@hkdn/database..." build
pnpm --filter @hkdn/api lint
```

- [x] Confirm lint passes without casts or disabling TypeScript checks. Root `turbo.json` already declares `lint.dependsOn = ["^build"]`; preserve it.
- [x] Re-run root lint as part of the release gate, including a fresh dependency build so stale generated clients cannot conceal failures. Root lint/test/build completed 20/20 tasks successfully.

### Task 2: Bridge auth identity and return real memberships

**Files:**
- Create: `apps/api/src/identity.ts`, `tests/fixtures/business-identity.sql`, `tests/identity.integration.mjs`.
- Modify: `apps/api/src/database.ts`, `apps/api/src/auth.service.ts`, `apps/api/src/app.ts`, `tests/helpers.mjs`, `tests/auth.integration.mjs`, `package.json`.

**Interfaces:**
- Consume existing `Queryable.query(sql, params)` and `Database.transaction(callback)`.
- `linkBusinessUser(tx: Queryable, authUserId: string): Promise<string>` resolves the canonical business ID without overwriting an existing business account.
- `readBusinessUser(db: Queryable, businessUserId: string)` returns a safe user projection and memberships; never return hashes.
- Login validates the password and `status='active'` from `public.users`; the JWT subject is the business ID. Sessions still reference the preserved auth storage user.

- [ ] Write failing tests for identity and membership behavior. Extend the PGlite fixture with public identity tables matching the business columns, enums and foreign keys in `0001_initial.sql`, before running the auth migration.

```js
test('verification links a business identity without automatically granting tenant access', async () => {
  const s = await verified();
  const user = (await f.db.query('SELECT id, status FROM public.users WHERE email=$1', [s.email])).rows[0];
  assert.equal(user.status, 'active');
  const login = await request('/auth/sessions', 'POST', {login:s.email, password}, s.cookies);
  assert.equal(login.data.data.id, user.id);
  assert.deepEqual(login.data.data.memberships, []);
  const link = (await f.db.query('SELECT business_user_id FROM hkdn_auth.users WHERE email=$1', [s.email])).rows[0];
  assert.equal(link.business_user_id, user.id);
});
```

Also seed two public users, two tenants and distinct memberships in the identity fixture. Assert `/me/tenant-memberships` returns only the signed-in user's rows, reflects revoked membership status without granting access, and never returns the other user's tenant ID. Set the signed-in user's status to `suspended` and then `disabled`; assert login, refresh and `/me` reject the account. Run `node --test tests/identity.integration.mjs` after building the API to observe the missing-link/membership failures.

- [ ] Add a transaction-safe bridge after the existing auth tables are created. Introduce the nullable foreign key first, then backfill and make it mandatory once all legacy rows are mapped:

```sql
ALTER TABLE hkdn_auth.users ADD COLUMN IF NOT EXISTS business_user_id uuid;
INSERT INTO public.users(id,email,display_name,password_hash,status,email_verified_at)
SELECT id,email,display_name,password_hash,'active',verified_at
FROM hkdn_auth.users WHERE business_user_id IS NULL
ON CONFLICT(email) DO NOTHING;

UPDATE hkdn_auth.sessions s SET revoked_at=COALESCE(s.revoked_at,now())
FROM hkdn_auth.users a JOIN public.users b ON b.email=a.email
WHERE s.user_id=a.id AND a.business_user_id IS NULL AND a.id<>b.id;

UPDATE hkdn_auth.users a SET business_user_id=b.id
FROM public.users b WHERE a.business_user_id IS NULL AND b.email=a.email;
```

Add an idempotently named unique index on `business_user_id`, a foreign key to `public.users(id)` with `ON DELETE RESTRICT`, and a NOT NULL constraint after the backfill. Keep existing auth IDs so session foreign keys are preserved. Backfill only unmapped rows. Wrap schema work in the existing advisory-lock transaction; fail rather than silently skipping a missing business schema.

- [ ] Implement shared identity helpers in `identity.ts`. Use canonical business credentials and status for login; successful login creates the auth-storage link for an existing public account if absent. During OTP verification, insert a public user only if its email is absent; do not replace existing hashes or reactivate suspended accounts. Insert/link the auth storage row in the same transaction. New public IDs and their auth storage IDs can match; existing public IDs always take precedence.

- [ ] Resolve membership rows with a server-selected user ID, never a body/header-selected user ID:

```sql
SELECT m.tenant_id AS "tenantId", r.code AS role, m.status
FROM public.tenant_memberships m
JOIN public.roles r ON r.id=m.role_id
JOIN public.tenants t ON t.id=m.tenant_id
WHERE m.user_id=$1
ORDER BY m.created_at,m.id;
```

Return all of that user's membership statuses as informational data. No controller in this task grants business access based only on this list; subsequent tenant guards must resolve active memberships and active/trial tenants. `/me/tenant-memberships` uses the memberships returned by authenticated `me`, replacing its unconditional empty array. Canonical user projection includes `id`, `displayName`, `email`, `status` and `memberships`.

- [ ] On refresh and access-token validation, join auth sessions through `business_user_id` and require canonical account status to be active. If an account is no longer active, revoke its session family and return the existing generic unauthorized response. Preserve OTP rate limiting, non-enumeration, refresh replay detection and cookie protections.

- [ ] Add migration regression tests: legacy-only account preserves ID/hash; overlapping email preserves public ID/hash/status/membership and invalidates legacy access; applying migration twice produces one business row and one link. Assert a new verified account still has no membership. Run these with isolated PGlite fixtures rather than editing real user records.

- [ ] Update `test:auth` to run both original auth tests and the identity integration tests. Run all tests and API lint; retain original duplicate-registration and token-rotation assertions.

### Task 3: Validate Docker and the release, then commit

**Files:** existing pending fixes in `.dockerignore`, `Dockerfile`, `docker-compose.yml`, `docs/handoffs/2026-10-11-auth-merge.md`; CI `.github/workflows/ci.yml`; root `package.json`.

**Interfaces:** root pnpm tasks are the CI gate; Compose uses an ignored local environment override for the existing volume.

- [ ] Add the auth/identity suite to CI explicitly:

```yaml
      - name: Run auth and identity integration tests
        run: pnpm test:auth
```

- [ ] Run the release checks:

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm test
pnpm test:auth
pnpm --filter @hkdn/api e2e -- --runInBand
pnpm build
git diff --check
```

Check generated OpenAPI contracts match the specification. If generation changes the tracked result, inspect the diff and regenerate with the pinned dependencies; do not manually patch generated types. Check Node version compatibility with the imported auth web before declaring CI healthy.

- [ ] Run RLS integration tests against the existing isolated `hkdn_test` database with its non-bypass application role; never seed RLS fixtures in `hkdn_db`. Obtain the test-role credentials from local configuration or ask the user if unavailable; do not reset them.

- [ ] Rebuild/restart API using the existing volume:

```sh
docker compose --env-file .env --env-file .env.docker.local up -d --build api
```

Confirm migration completes, health returns 200, auth web returns 200, and an invalid registration from origin `http://localhost:3002` returns 422, not 403. Confirm the existing auth user's business link exists without printing personal data/hashes. No test email or account creation in the real database unless the user requests it.

- [ ] Update the handoff: explain that `public.users` is authoritative, `hkdn_auth.users` is compatibility/session storage, and a genuinely unassigned account correctly has no memberships. Record actual check results and any unresolved limitations. Keep `.env.docker.local` ignored.
- [ ] Inspect `git status` and the complete diff. Commit only the reviewed release fixes after all applicable checks pass. Preserve the user's prior authorization to promote to main, but do not push main if any blocking check is still failing; fetch origin and verify merge compatibility before promotion.

## Execution record

- Task 1 complete: regenerated the Prisma client/dependency outputs; API lint
  passed without casts or disabled checks.
- Task 2 complete: subagent implementation and independent review, followed by
  regression fixes. Final auth/setup/identity suite: 27/27 passed. Legacy
  identity migration: 13 grouped checks on disposable PostgreSQL passed,
  including independent-connection concurrency and idempotence.
- Task 3 verification complete: monorepo lint/test/build 20/20 successful tasks;
  actual PostgreSQL RLS/health 7/7 passed; generated OpenAPI contracts current;
  web typecheck, API e2e, frozen-lockfile Docker builds and deployment smoke
  checks passed. Commit/promotion is the coordinator's final action.

### Rulings and review fixes

- Missing existing test-database credentials: use disposable PostgreSQL with
  isolated roles instead of modifying `hkdn_test`, resetting credentials or
  adding fixture data to the user's database. Temporary containers were removed.
- Forced RLS hides cross-tenant membership discovery: add only a SELECT self
  policy with transaction-local, server-verified canonical user context. Keep
  existing tenant/write policies and explicit query user filters. A database
  credential compromise remains outside the trusted application-context model,
  as it already was for `app.current_tenant_id`.
- Membership collection contract: return real membership IDs and ISO creation
  timestamps rather than weakening the OpenAPI schema.
- A SELECT-only role must reject writes with a permission error. The real-PG
  test now asserts that rejection; a separate UPDATE-granted PGlite test proves
  the policy itself still denies writes.
- Deployment ledger-gap retries: atomically drop/recreate only the newly owned
  SELECT policy. The retry test failed before the fix (42710), passed afterward,
  and real PostgreSQL ledger-gap recovery also passed.
- Ambiguous duplicate legacy identity mappings fail transactionally rather than
  guessing which account owns another account's credentials or memberships.

### Non-blocking limitations

- Existing OpenAPI operation-description warnings remain; there are no lint
  errors. Historical password formats other than the existing scrypt format
  were not introduced. Base health readiness is still the original static
  handler. Membership discovery is informational, not a replacement for tenant
  authorization guards. No external Gmail test email was sent by this work.
