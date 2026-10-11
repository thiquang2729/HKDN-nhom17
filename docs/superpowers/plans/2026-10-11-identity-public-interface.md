# Identity Public Interface Implementation Plan

> **For agentic workers:** Use `executing-plans` inline. User authorized this prerequisite to Task 7; do not commit or push.

**Goal:** Export existing token/session authentication and fresh tenant RBAC resolution through a public NestJS application interface.

**Architecture:** A dynamic IdentityModule registers the existing AuthService instance, exports IdentityAccess and retains the existing AUTH alias. Consumers never access Identity tables. Tenant selection is checked against AuthService.me discovery before transaction-local tenant context is established; membership, user, tenant and permissions are then re-read inside the transaction.

**Tech Stack:** Existing NestJS, pg Database abstraction, @hkdn/contracts, @hkdn/database, Jest and existing auth regression harness.

**Spec:** ADR-007, `.spec/design/07-api-architecture.md` sections 3, 4 and 8; existing migration 0003 and AuthService.me.

## Global Constraints

- Preserve existing JWT secret, issuer, audience, session revocation and account-status checks.
- No migration, HTTP endpoint, event or vendor dependency changes.
- No role-name permission fallback; only role_permissions grants authority.
- Reuse the existing identity-discovery exception exclusively through AuthService.me; do not expand RLS exceptions.
- Facility/room/resident scope and worker service authority are not Identity membership permissions and remain separate owner interfaces.
- No commit or push.

## Review Focus

- Requested tenant must match an active discovered membership before any tenant transaction.
- Fresh state must reject a revoked membership, suspended tenant or unverified contact.
- Missing permission rows must grant nothing.
- Authentication/database failures must preserve error semantics and never expose credentials in the public result.
- Exported NestJS interface and legacy AUTH token must share the same existing AuthService instance.

## Task 1 — Public application boundary and tests

**Files:** Create `apps/api/src/modules/identity/{identity-access.ts,identity-access.service.ts,identity.module.ts,index.ts}` and `apps/api/test/identity/identity-access.spec.ts`; modify `apps/api/src/app.ts` and Jest configuration in `apps/api/package.json`.

**Consumes:** `AuthService.me(accessToken)`, `Database.transaction`, `requireRequestedTenantContext`, unchanged `VerifiedTenantContext`.

**Produces:** `IdentityAccess.authenticateAccessToken(token)` returns only server-authenticated userId and active tenant IDs. `IdentityAccess.resolveTenantContext({accessToken, requestedTenantId, correlationId?, requiredPermissionCodes?})` returns frozen VerifiedTenantContext or throws an existing Problem. Neither result grants facility/room access.

- [x] Write and run tests before implementing: valid identity excludes secrets/inactive memberships; missing/invalid session rejects; malformed/missing/foreign tenant is rejected before a tenant transaction; fresh state revocation denies; required permissions deny by default; correlation validation/replacement and database failures; sibling consumer can inject IdentityAccess.
- [x] Implement the interface, service and dynamic module. Set `app.current_tenant_id` only after validated membership discovery. Re-read Identity-owned membership and platform user/tenant state; query only role_permissions for grants. No query of Facilities/Contracts tables.
- [x] Import IdentityModule.register(auth) in createApp and preserve AUTH controller injection via its exported alias.
- [ ] Run targeted unit tests and root lint/test/integration/build. Run existing auth regression harness to check runtime wiring and JWT/session compatibility. Record actual failures without claiming unavailable services passed.
- [x] Write handoff with usage, verification evidence and remaining Task 7 dependencies. Leave Task 7 checkboxes unchanged.

## Execution ledger

- Preflight: clean dev-thi; user explicitly expanded scope to implement Developer A's public interface first.
- Boundary: this prerequisite does not implement realtime audience scopes or worker tenant discovery.
- Verification: 14/14 unit, 6/6 PGlite integration and 27/27 existing auth regressions PASS; root lint/test/build PASS. Root test:integration attempted and FAIL because dedicated test DB URLs are unset; PostgreSQL 16 gate remains open.
- Ruling: retain the existing pg transaction abstraction with parameterized transaction-local tenant set_config instead of constructing a second Prisma connection — matches existing auth ownership and RLS semantics; cost if wrong: transaction adapters could drift and need consolidation by the database owner.
- Ruling: make the public bootstrap IdentityModule global and register once — sibling modules under BaseAppModule need access without re-registering AuthService; cost if wrong: duplicate registration can create competing providers, so composition root is the only registration point.
- Final fresh-context review: no Critical/Important findings in this prerequisite scope. No code changes requested at the final review gate.
- Final: minor (deferred): uppercase UUID header is syntactically accepted but exact membership comparison rejects it; canonical lowercase IDs are currently required for authorization.
- Final: minor (deferred): add deterministic integration coverage for revocation specifically between discovery and tenant transaction; fresh-state denial is covered by SQL assertions/unit mock and separate real-state integration tests, not that exact interleaving.
