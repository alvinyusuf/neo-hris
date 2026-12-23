---
id: TASK-WEB-001
type: task
status: review
owner: fe
created: 2026-12-18
updated: 2026-12-18
priority: high
tags: [hris, task, web, auth]
---

# TASK-WEB-001 — Authentication UI

## Objective
Implement the Next.js login, forced-change, logout, and admin-reset UI against the auth contract.

## Context and source documents
[[FRONTEND-ARCHITECTURE]] §4, [[API-CONTRACT]], [[openapi.yaml]], [[AUTHENTICATION-ARCHITECTURE]].

## Scope
Login form (email, password, optional company code); generic credential errors; forced password change; logout; admin reset form (admin-supplied temporary password, never generated/displayed/logged); 429/403 states; no token in localStorage.

## Exclusions
Employee pages (TASK-WEB-002), provisioning (WEB-002).

## Dependencies
TASK-SYS-001.

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| fe | UI + forms + tests | Pages and component tests |
| sa | Contract review | Review |

## Acceptance criteria
- [ ] Login works with/without company code.
- [ ] Forced change blocks the app shell.
- [ ] Reset form returns 204 and clears the password state.
- [ ] No token is stored in localStorage/sessionStorage.

## Files expected to change
`apps/web/app/login/**`, `apps/web/app/(app)/layout.tsx`, `apps/web/lib/**`, tests.

## Verification plan
Component tests with mocked API; web smoke against a running API.

## Decisions / assumptions
Refresh token is httpOnly cookie; access token in memory.

## Progress log
- 2026-12-18: Task record created.
- 2026-12-22: Implemented real web auth against the backend: login with `company_code`/email/password and `X-Auth-Transport: web`, in-memory access token, HttpOnly refresh cookie plus double-submit CSRF, single-flight refresh on `AUTH_TOKEN_EXPIRED`, protected app shell with role/permission-aware navigation, forced password-change redirect, and logout. Connected MVP screens: employees list/detail (create, edit, status, provisioning, emergency contacts), attendance event/day history, leave balances/requests/decisions/cancellation, and company settings/holidays/work locations. Web typecheck and production build PASS (10 routes). Independent QA pending.
- 2026-12-23: Added explicit credentialed CORS configuration for browser clients (`WEB_ORIGIN`, never `*`, allowed `X-Auth-Transport`/`X-CSRF-Token`/`Idempotency-Key`). Web typecheck and production build re-run PASS. No live browser/server runtime verification was executed in this environment; API-level web transport remains covered by the backend E2E suite.
- 2026-12-22: Local runtime verified: fixed the API port defect (`API_PORT` was ignored in favor of `PORT`, fallback now 3001) and documented that Next.js uses `PORT`. Playwright (Chromium) added and configured; 4 browser E2E tests PASS against the running API + web stack: unauthenticated redirect, company-code login + session restoration after reload + logout, invalid-credentials error, and employee leave submission followed by manager approval in an independent browser context. CORS allow/deny verified at runtime.
- 2026-12-23 (later): F-08 corrected so a Friday start is skipped (both range dates are working weekdays); `leave-dates` Playwright unit tests 2/2 PASS. F-09 now reads the attendance projection by its captured id; backend full suite 13 suites / 96 tests PASS. F-10 corrected the seed-authorization wording in DEVELOPMENT.md. Device auth-lifecycle integration test failed to load and is NOT claimed as passing; the correlated 13-step cross-platform scenario is not complete.
- 2026-12-23: F-06/F-08 hardening: the demo seed now validates the URL structurally, requires `ALLOW_DEMO_SEED=true`, rejects production/non-local/non-designated databases, verifies the fixture tenant identity and runs cleanup+reseed atomically; Playwright `globalSetup` no longer authorizes seeding automatically (`E2E_SEED=1` required). Leave E2E dates are derived from the current year and adjusted to weekdays. Re-ran Playwright against `neo_hris_e2e`: 4/4 PASS. Backend suite re-ran 13 suites / 96 tests PASS.
- 2026-12-22: Replaced randomized leave E2E data with a deterministic fixture. Added the guarded `seed:demo` entrypoint (`ALLOW_DEMO_SEED=true` + localhost DATABASE_URL only) and Playwright `globalSetup`; the leave test now identifies the exact request by its fixed date range, approves that row, and verifies the employee-side APPROVED status plus `used=2 / pending=0 / available=10`. Two consecutive Playwright runs PASS 4/4. Flutter toolchain was discovered at `D:\flutter`; `flutter pub get`, `flutter analyze` (no issues) and `flutter test` (3/3) PASS; `flutter build apk --debug` is blocked by insufficient disk space, and no Android device is connected.

## Final report
Pending.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]].
