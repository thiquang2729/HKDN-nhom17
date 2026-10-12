# Admin and Resident Login Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task after approval. No commits or pushes without explicit authorization.

**Goal:** Integrate real login, session recovery, portal access checks and logout into admin and resident.

**Architecture:** Reuse the existing auth web on port 3002 for credential submission, refresh-token rotation and logout. Portal frontend session checks use narrow same-origin GET proxies to the existing `/api/v1/me` endpoint, forwarding only the access cookie. This respects the backend's single allowed write origin and existing HttpOnly cookie paths without modifying API or database code. Portal access checks are UI gates, not substitutes for backend tenant/facility authorization.

**Tech Stack:** Existing Next.js apps, React, Fetch, existing auth API and HKDN design system; no new dependencies.

**Spec:** User request to integrate login into admin and resident; existing API contract in `.spec/api/openapi.yaml` and auth constraints in `docs/handoffs/2026-10-11-auth-merge.md`.

## Global Constraints

- Do not modify `apps/api`, `apps/worker`, `packages/database` or schema.
- Preserve all uncommitted Energy UI work.
- Never store passwords or tokens in browser storage.
- No commit or push.
- Existing business pages still contain mock data; login does not make those records user-specific.

## Review Focus

- External or malformed return URLs must never cause an open redirect.
- Expired sessions must refresh only through the auth web, not bypass origin validation.
- Network/API failures must show retry UI rather than redirect loops.
- No active membership or wrong role must show denied/pending access, not portal data.
- Logout must revoke the actual server session before confirming success.

## Task 1: Safe auth-web portal navigation

**Files:** Create `apps/web/lib/portal-navigation.ts`, `apps/web/app/truy-cap/page.tsx`, `apps/web/app/dang-xuat/page.tsx`; modify `apps/web/app/dang-nhap/page.tsx`; add `apps/web/test/portal-navigation.test.ts` using the app's existing test tooling.

**Interfaces:** `Portal = 'admin' | 'resident'`; `portalDestination(portal: Portal): string`; accepted destinations are configured fixed portal origins, never arbitrary URL query values.

- [ ] Test fixed destination selection and rejection of invalid portal values/external URL parameters.
- [ ] Implement destination mapping with admin default `http://localhost:3000/energy` and resident default `http://localhost:3001/energy`; deployments configure their exact portal origins.
- [ ] `/truy-cap?portal=admin|resident` loads `/me`, refreshes once using existing `refreshSession()` on 401, then navigates to the fixed portal destination. A second 401 navigates to `/dang-nhap` retaining only the validated portal value. Other failures show an actionable retry state.
- [ ] Login keeps existing validation, rate-limit messages and verification flows. On success, return to the requested fixed portal; normal auth-web users still go to `/tai-khoan`.
- [ ] Logout presents an explicit confirmation action that calls existing `DELETE /auth/sessions`, then navigates to login preserving the portal context. Do not mutate a session automatically on a GET navigation.
- [ ] Run auth-web typecheck and navigation tests.

## Task 2: Portal session checks and role gates

**Files:** Create in each of `apps/admin` and `apps/resident`: `app/api/v1/me/route.ts`, `lib/portal-auth.ts`, `components/auth/PortalSessionGate.tsx`; add session/proxy tests to each app's `test/` directory.

**Interfaces:** Session response follows `UserEnvelope` from `@hkdn/contracts`; gate consumes `children: React.ReactNode`. Active roles: admin accepts `landlord`, `manager`, `accountant`, `technician`, `security`; resident accepts `resident`. Require membership `status === 'active'` and user active status.

- [ ] Test missing/expired cookie, upstream 401, upstream outage and active/revoked/wrong-role memberships.
- [ ] Implement GET-only proxy to a server-configured API base. Forward only `hkdn_access` from the incoming request's cookies, never accept an upstream URL from query parameters. Preserve upstream status; set `Cache-Control: no-store`; use a bounded request timeout.
- [ ] Implement client gate that renders only a loading state until `/api/v1/me` confirms the session and portal role. Missing/expired session navigates to the fixed auth-web `/truy-cap` route. API outages show retry UI; wrong/no active role shows a clear access message and logout action.
- [ ] Revalidate on page visibility/focus and periodically; cancel in-flight checks on unmount and avoid concurrent checks. Hide protected children when session revalidation reports 401 or denied access.
- [ ] Run each portal's tests and lint.

## Task 3: Connect portal UI and document limitations

**Files:** Modify `apps/admin/app/(admin)/layout.tsx`, `apps/admin/app/(auth)/login/page.tsx`, `apps/admin/app/page.tsx`, `apps/resident/app/(portal)/layout.tsx`, `apps/resident/app/page.tsx`; create `apps/resident/app/login/page.tsx`; create `docs/handoffs/2026-10-12-portal-login.md`.

**Interfaces:** Both `/login` pages navigate to the existing auth-web entry route with a fixed portal value. Logout navigates to the confirmation route, not a fake login link.

- [ ] Wrap portal layouts and resident home in their session gates without rewriting the Energy implementation.
- [ ] Replace hardcoded signed-in names with the verified session display name where applicable; do not present mock room/facility values as authoritative identity assignments.
- [ ] Wire real logout entry actions in both layouts. Keep keyboard labels and visible loading/error feedback.
- [ ] Check unauthenticated entry, valid login, role denial, expired access with valid refresh, refresh expiry, logout and upstream outage.
- [ ] Run targeted lint/build/test for admin, resident and web using existing scripts. Report exactly which checks ran; do not claim browser verification without a browser.
- [ ] Document required origins, localhost same-host cookie assumption, production cross-host cookie limitations, membership requirements and remaining mock business data.

## Execution

Recommended: implement inline in this session after the user approves the architecture and active-role policy. No delegation is necessary for these closely related changes.

## Completion (2026-10-12)

All three tasks implemented and verified. Execution evidence, deviations and final fresh-context review fixes are recorded in `docs/handoffs/2026-10-12-portal-login-progress.md`. Runtime/configuration and remaining development-mode test limitation are documented in `docs/handoffs/2026-10-12-portal-login.md`. No commits or pushes.
