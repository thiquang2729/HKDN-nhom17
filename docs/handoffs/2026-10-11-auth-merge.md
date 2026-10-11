# Auth integration after dev-quang / dev-thi merge

## Resolution

Keep Thi's pnpm/Turborepo workspace, NestJS base module, health endpoints,
business database migrations, specs, documentation and skills. Load Quang's
registration/session controllers alongside the base module through `createApp`.
The production entrypoint runs the auth schema migration, SMTP worker and
scheduled cleanup, and closes them on shutdown.

Auth continues to use the separate `hkdn_auth` schema. It does not replace
business tables or establish tenant memberships: the imported auth code still
returns an empty membership list. Tenant identity mapping is follow-up work.

## Local startup

1. `pnpm install --frozen-lockfile`
2. `pnpm setup` (generates auth secrets and adds missing environment variables;
   preserves existing values).
3. Configure SMTP credentials in `.env`.
4. `docker compose up -d postgres redis mosquitto`
5. `pnpm --filter @hkdn/api dev`
6. `pnpm --filter @hkdn/web dev`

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
  SMTP delivery/retry and merged health routes.
- `pnpm --filter @hkdn/api test -- --runInBand`
- `pnpm --filter @hkdn/api e2e -- --runInBand`
- `pnpm --filter @hkdn/web typecheck`

Verified 12 auth/setup tests, 3 API unit tests and 2 API e2e tests, plus auth web
production build and `docker compose config --quiet`. Containers and external
Gmail delivery were not exercised. API lint currently fails on the unchanged
`test/rls/tenant-isolation.int-spec.ts` (`facilities` inferred as `unknown` and
callback parameters as implicit `any`); this is outside the auth integration.

Health routes remain `/health/live` and `/health/ready` as in Thi's base API;
auth routes use `/api/v1`. The base readiness handler remains the existing
static handler, not a comprehensive database/Redis readiness probe.
