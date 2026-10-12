# Portal login integration

## Entry points

- Admin: `http://localhost:3000/login` or any admin business route.
- Resident: `http://localhost:3001/login`, `/` or any resident business route.
- Shared auth web: `http://localhost:3002/truy-cap?portal=admin|resident`.
- Logout: explicit confirmation on `http://localhost:3002/dang-xuat?portal=admin|resident`; GET alone does not revoke a session.

Authentication uses the existing real API. Credentials are submitted only from auth web, preserving its configured `WEB_ORIGIN`, CORS, HttpOnly cookies, rate limiting and refresh-token rotation. No auth backend, worker or database files were changed.

## Portal access

The browser requests the portal's GET-only `/api/v1/me` proxy. This path is important: the existing access cookie is scoped to `/api/v1` and is not sent to page routes such as `/energy`.

The proxy forwards only `hkdn_access` to the fixed API `/me` endpoint, does not relay Set-Cookie, is never cached and has an 8-second timeout. UI gates hide business content until the verified user is active and has an active membership:

- Admin: `landlord`, `manager`, `accountant`, `technician` or `security`.
- Resident: `resident`.

Newly registered accounts are not assigned a role automatically. They see a pending-access message and must contact the landlord/administrator. Wrong, revoked or missing active roles do not bypass the gate. This change does not create demo users or alter memberships.

Gates revalidate on focus, visibility, pageshow and every 60 seconds while visible. A 401 sends the user through auth web for one refresh attempt. Refreshes are coordinated between same-origin auth-web tabs with Web Locks and a fresh `/me` check inside the lock, preventing rotating-token replay. Browsers without Web Locks require login after access expiry instead of attempting unsafe refresh. A failed cookie handoff is latched until explicit retry or successful verification, preventing automatic redirect loops. Network errors show retry feedback, not a login loop.

## Configuration and deployment limits

Build-time frontend environment:

| App | Variable | Default |
| --- | --- | --- |
| Admin/resident | `NEXT_PUBLIC_AUTH_WEB_ORIGIN` | `http://localhost:3002` |
| Auth web | `NEXT_PUBLIC_ADMIN_ORIGIN` | `http://localhost:3000` |
| Auth web | `NEXT_PUBLIC_RESIDENT_ORIGIN` | `http://localhost:3001` |
| Auth web | `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api/v1` |

Portal server upstream priority: `AUTH_API_URL`, then existing `API_URL`, then `NEXT_PUBLIC_API_URL`, then `http://localhost:4000`. For Docker use the internal API origin `http://api:4000`; the proxy always targets `/api/v1/me`.

Use exactly **localhost** for every local app and API, not a mix of localhost, 127.0.0.1 and LAN IP. Cookies are shared across localhost ports, not across different hosts. Existing cookies are host-only: separate production subdomains require a separately approved backend cookie-domain/SSO deployment design. These changes do not pretend that cross-host login is supported.

The portal gates are frontend presentation checks, **not backend tenant/facility authorization**. Existing API authorization remains authoritative for real business endpoints. Business routes still contain mock/demo records, not account-specific room, tenant, invoice or telemetry data. Shells explicitly label that limitation. Do not deploy demo pages as if they contained protected production records.

## Verification

- Targeted admin/resident lint, TypeScript checks and builds; auth-web typecheck/build.
- Unit/SSR suites: admin 8, resident 9, auth web 7 tests (24 total).
- `node tests/portal-login.browser.mjs`: 13 passing headless Chrome/Edge scenarios against the three running production frontends. Session/API responses are mocked; no database writes or real credentials. Includes anonymous navigation, login form submission/portal return, valid/wrong role, focus revalidation, expired access, cross-tab rotation, failed cookie handoff, outage feedback and explicit logout.
- Fresh-context review caught cross-tab replay and handoff-loop issues. Both were reproduced with failing regression tests and fixed.

No real user password was requested or used to test login; successful real-account login still requires a verified account with an existing active membership. No Git commit or push.

## Local runtime

The latest frontends run as local `pnpm --filter @hkdn/{admin,resident,web} start` processes on ports 3000, 3001 and 3002. The previous web Docker container was stopped to free port 3002; API, worker and infrastructure were left running. Existing admin/resident Docker containers remain stopped from the earlier preview session. Images have not been rebuilt, so restarting those containers would serve older frontend code.

## Remaining verification gap

Production-browser lifecycle flows are covered by the smoke test. React development Strict Mode effect cleanup has code-level abort/single-flight safeguards but no mounted development-mode regression test yet.
