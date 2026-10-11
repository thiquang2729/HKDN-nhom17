# Auth integration after dev-quang / dev-thi merge

## Resolution

Keep Thi's pnpm/Turborepo workspace, NestJS base module, health endpoints,
business database migrations, specs, documentation and skills. Load Quang's
registration/session controllers alongside the base module through `createApp`.
The production entrypoint runs the auth schema migration, SMTP worker and
scheduled cleanup, and closes them on shutdown.

`public.users` is authoritative for identity, password and account status.
`hkdn_auth` retains OTP/mail/session storage and a mandatory unique user link.
Legacy backfill preserves business IDs, passwords, statuses and assignments;
sessions conflicting with an existing business identity are revoked. Public
registration does not assign tenants or roles. Memberships are read from the
authenticated user's actual assignments, including their status, ID and timestamp.

Apply authoritative database migrations before starting the API. Migration
`0003_membership_identity_discovery.sql` adds SELECT-only discovery for the
transaction-local, server-verified `app.current_user_id`. Forced tenant RLS and
write policies remain intact; identity context does not authorize facilities or
other tenant-owned data. Informational memberships are not tenant authorization.

## Local startup

1. `pnpm install --frozen-lockfile`
2. `pnpm setup` (generates auth secrets and adds missing environment variables;
   preserves existing values).
3. Configure SMTP credentials in `.env`.
4. `docker compose up -d postgres redis mosquitto`
5. Export `DATABASE_URL` for the intended local database, then run
   `pnpm --filter @hkdn/database migrate:deploy`.
6. `pnpm --filter @hkdn/api dev`
7. `pnpm --filter @hkdn/web dev`

Admin remains on port 3000, resident on 3001, auth web uses 3002. Set `WEB_ORIGIN`
to the exact auth web origin; cookie/CORS protection rejects other write origins.
Existing `.env` values are not overwritten: update `WEB_ORIGIN` manually if it
still points to port 3000. `pnpm setup` also syncs the web's public API URL.

For containers, `docker compose up --build` uses the root pnpm Dockerfile for
all apps, including auth web. The API requires `.env` with generated auth
secrets. The imported app-specific npm Dockerfiles/package-lock are legacy
artifacts, not the supported merged workspace startup path.

## Checks

- `pnpm test:auth`: registration, verification, cookies, token rotation,
  SMTP delivery/retry, canonical identities, status enforcement, membership
  discovery under forced RLS and merged health routes.
- `pnpm --filter @hkdn/api test -- --runInBand`
- `pnpm --filter @hkdn/api e2e -- --runInBand`
- `pnpm --filter @hkdn/web typecheck`

Verified 27 auth/setup/identity tests, 3 API unit tests, 3 worker unit tests,
2 admin contract tests, 3 resident contract tests and 2 API e2e tests. Monorepo
lint/test/build completed 20 successful tasks. The former RLS test type error
was caused by a stale generated Prisma Client: rebuilding database dependencies
and generating the client resolves it without casts or weakening checks.
CI now explicitly runs the auth/identity integration suite. OpenAPI has existing
description warnings but no lint errors; generated contracts remain current.

Disposable PostgreSQL 16 verification covered 13 grouped identity checks,
including independent-connection concurrency, idempotence, citext matching,
canonical credential/status preservation and restrictive foreign keys. No
historical non-scrypt password format was added. No external Gmail test email
was sent during automated verification.

Final real PostgreSQL regression passed 5 RLS tests and 2 health e2e tests under
a SELECT-only, NOSUPERUSER NOBYPASSRLS application role. Own membership discovery
works without tenant selection; foreign memberships, writes and facilities
remain denied. Identity context clears on commit and rollback. Simulating a
missing `0003` ledger entry with its policy already present also passed: the
policy is safely recreated within one transaction and deployment recovers.

Health routes remain `/health/live` and `/health/ready` as in Thi's base API;
auth routes use `/api/v1`. The base readiness handler remains the existing
static handler, not a comprehensive database/Redis readiness probe.

## Docker verification on this machine

All services started successfully; auth web, admin, resident, API readiness and
Adminer returned HTTP 200. An invalid registration from the port-3002 origin
returned HTTP 422 (validation), confirming that CORS/origin protection accepts
the auth web. No external email was sent during this check.

The existing PostgreSQL volume uses different credentials from the current
`.env`. An ignored `.env.docker.local` supplies the existing database settings
and auth web origin without overwriting `.env` or resetting database users.
Restart this local stack with:

```sh
docker compose --env-file .env --env-file .env.docker.local up -d
```

Adminer uses port 8082 because 8080 is occupied. The Dockerfile now builds
workspace dependencies first and includes OpenSSL for Prisma. Nested `.env`
files and TypeScript incremental caches are excluded from the build context.

Final API/migrate images were rebuilt and deployed after the regression fixes.
Migration `0003` completed before API startup. The existing auth account retained
its storage ID and password, gained a canonical public identity, and had no
missing link. Auth/admin/resident/Adminer and API readiness returned HTTP 200;
an invalid registration from auth-web origin returned HTTP 422 as expected.
Database backup was saved to the approved local OpenCode temporary directory
before deployment, outside Git and the Docker build context.
