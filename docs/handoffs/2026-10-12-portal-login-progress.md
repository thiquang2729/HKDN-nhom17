# Execution ledger: docs/superpowers/plans/2026-10-12-portal-login-integration.md

- Pre-flight: auth web produces fixed portal navigation; both portal gates consume those same portal identifiers. Cookie path `/api/v1` requires a browser request at `/api/v1/me`, not cookies read from a page request.
- Ruling: work inline on existing `dev-thi`, preserving the uncommitted Energy work, rather than moving to a clean worktree where that work would be absent. No commits or pushes.
- Ruling: unavailable superpowers TDD/workspace helper skills are replaced by explicit Node test RED/GREEN runs and this ledger. The web app has no test script, so use Node 24 native TypeScript stripping for dependency-free unit tests.
- UI direction: preserve HKDN navy #18364C, paper #F6F7F8, white #FFFFFF, charcoal #26343D and border #E4E8EA with existing Be Vietnam Pro. Reuse auth-web shell; quiet, left-aligned error/pending states with one primary action, no new decorative UI.
- Task 1: complete. Navigation tests observed missing-module RED, then 6 navigation/recovery tests GREEN. `pnpm --filter @hkdn/web typecheck` passed.
- Task 2: complete. Both portal test files observed missing-module RED. Admin suite 6/6 and resident suite 7/7 GREEN, including proxy status/cookie handling and membership gates. Targeted ESLint passed for both portals.
- Ruling: retain app-local auth helpers instead of introducing a shared package or coupling UI to the contracts package. Costs a small amount of duplicated code; both apps have independent policy/proxy tests.
- Final fresh-context review found two Important issues: cross-tab refresh replay and failed-handoff periodic redirect loops. Regression tests observed RED for both before fixes.
- Ruling: browsers without Web Locks require login when access expires rather than attempting unsafe concurrent refresh. Cost: those older browsers lose automatic recovery, but do not revoke valid sessions through token replay.
- Final: fixed cross-tab refresh replay. Unit regression RED (2 rotations, expected 1) to GREEN; actual headless two-tab regression also RED on old build then GREEN on new build.
- Final: fixed failed-handoff loops. Both portal latch regressions RED to GREEN; headless focus/time-advance test confirms no renewed auth navigation after the cooldown.
- Task 3: complete. Both `/login` routes return 307 to their fixed central entry points. Real anonymous/invalid-cookie proxy checks return 401 with no-store. Production browser smoke passed 13 scenarios with mocked session/API responses, including login form submission, role denial, focus revalidation and explicit logout.
- Final verification: admin 8/8, resident 9/9 and auth web 7/7 tests GREEN; admin/resident ESLint GREEN; all three app builds GREEN; auth-web typecheck GREEN; git diff --check GREEN. No backend or database source changes, no commit/push.
- Final: minor (deferred): development Strict Mode mounted lifecycle coverage remains absent; SSR, unit and production-browser lifecycle coverage exists. Cost: development-only duplicate-effect regressions may not be caught by the current suite.
- Local preview: restarted only the three frontends as local production processes on 3000/3001/3002. Stopped the old web Docker container to free 3002; backend/infrastructure left running.
