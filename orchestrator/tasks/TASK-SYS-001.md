---
id: TASK-SYS-001
type: task
status: in_progress
owner: be
created: 2026-12-18
updated: 2026-12-20
priority: high
tags: [hris, task, sys, auth]
---

# TASK-SYS-001 — Authentication

## Objective
Implement the authentication/session lifecycle for Slice 1.

## Context and source documents
[[AUTHENTICATION-ARCHITECTURE]], [[ADR-004-sys-security-parameters]], [[API-CONTRACT]] §7, [[SECURITY-DESIGN]].

## Scope
Login with optional company code; short-lived access JWT; rotating hashed refresh token with reuse detection and 30-second grace; logout; admin reset (`user:manage`, 204, no secret); forced password change; Argon2id; rate limiting; CSRF for cookie endpoints; inactive-account 403 after valid credentials. Self-service password change preserves the current session family and revokes all other families (D-034).

## Exclusions
Tenant context/extension (TASK-SYS-002), authorization catalog (TASK-SYS-003), audit service (TASK-SYS-004), provisioning (TASK-EMP-001).

## Dependencies
[[SLICE-001-SYS-EMP-WEB]] scaffold ([[TASK-SCAF-001]], [[TASK-DB-001]]).

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| be | Implement module and integration tests | Auth endpoints + tests |
| sa | Contract validation | No contract drift |
| qa | Independent negative tests | Evidence report |

## Acceptance criteria
- [ ] AC-SYS-AUTH-01…18 pass.
- [ ] No plaintext password or token is returned or logged.
- [ ] Refresh reuse outside grace revokes the family.
- [ ] Admin reset returns 204 and forces change.

## Files expected to change
`apps/api/src/modules/sys/auth/**`, `apps/api/prisma/schema.prisma` (sessions), tests.

## Verification plan
Unit + integration against real PostgreSQL; cookie and mobile body transports; role/inactive/rate-limit negatives.

## Decisions / assumptions
ADR-004 defaults are the approved baseline (D-032); values remain configurable.

## Progress log
- 2026-12-18: Task record created; not started.
- 2026-12-18: Status set to **blocked** pending PostgreSQL availability. Unit/contract work is not integration-ready; no test can be claimed until [[TASK-DB-001]] completes.
- 2026-12-18: Acceptance extended to AC-SYS-AUTH-01…18 (D-034 password-change scope) after the final contract review.
- 2026-12-18: Database dependency satisfied (TASK-DB-001 DONE). Task remains blocked pending explicit founder authorization to implement. Schema gaps to address during implementation: `sessions.refresh_token_hash` unique, `absolute_expires_at`, `rotated_at`.
- 2026-12-19: Founder approved FF-05 Option A (5 password evaluations, attempts 6–10 counted and rejected 429, 15-minute lock at the 10th), `company_code` as canonical login identity, application email normalization with functional unique index `(tenant_id, lower(email))`, SYS-001 ownership of `tenants.status` and `auth_attempts` (Migrations B/C separate from KI-013), and the auth dependencies (`@node-rs/argon2`, `@nestjs/jwt`, dev `supertest`/`@nestjs/testing`). The D-019 amendment and decision-register entries must be prepared and verified; the task remains **BLOCKED** until FF-02/03/06/07/10/11/12 are explicitly confirmed and the contract prerequisites are met.
- 2026-12-19: Founder explicitly approved FF-02 (company code mandatory for web/mobile/API with transition), FF-03 (stored code immutable; aliases input-only and mapped before keying), FF-06 (30-day post-absolute retention, CLI + external scheduler), FF-07 (admin unlock with `user:manage`, audit, monitoring), FF-10 (coarse IP cap default 100/15 min, configurable), FF-11 (IPv6 `/64`), and FF-12 (TOST protocol; ±5 ms provisional margin after pilot). These are recorded as founder decisions. On 2026-12-19 the founder verified the reconciliation ("ya setuju"), and D-038–D-048 were registered in [[DECISION-REGISTER]]. D-019 remains unmodified; its amendment is a final draft pending a separate approval. TASK-SYS-001 remains **BLOCKED** pending final contract consistency and Prisma self-relation verification.
- 2026-12-19: D-019 Amendment V4 recorded with **conditional approval only**; independent audit returned PASS WITH FINDINGS (0 High, 5 Medium, 5 Low; M1–M5 open). Prisma composite self-relation validated on a temporary schema and the trigger/SET NULL behavior runtime-verified on a disposable PostgreSQL database; Prisma drift against migrations remains NOT VERIFIED. D-019 official unchanged; task remains BLOCKED.
- 2026-12-20: Founder granted final approval to D-019 Amendment V4; registered as D-049. Core contract docs aligned (OpenAPI, API-CONTRACT, AUTHENTICATION-ARCHITECTURE, DATABASE-DESIGN DB-OQ-02, BACKEND-ARCHITECTURE) and AC-SYS-AUTH-19…23 added. M2 and M5 remain open (M5 code unregistered). **M3 disposition:** remains OPEN and separate; `tenant_id` on `auth_attempts`/`auth_attempt_events` and Migration C are blocked pending explicit founder approval and must not be implemented silently. **Increment plan:** 0 gate verification (PostgreSQL + Prisma drift); A session integrity (KI-013 fields); B `tenants.status`; C auth core (company_code resolution, JWT, Argon2id); D attempt ledger/lockout after M3; E tests/QA. **Gate check 2026-12-20:** Docker daemon/PostgreSQL unavailable in this environment, so no integration-tested increment can start. Task remains BLOCKED until the DB is available and M3 is dispositioned for the attempt-ledger increment.
- 2026-12-20 (resumed after Docker activation): PostgreSQL 16 verified healthy; Prisma schema valid; 3 migrations applied; dev-DB and disposable-DB drift checks clean. **Increment A DONE:** session integrity (`absolute_expires_at` required anchor, `rotated_at`, unique `refresh_token_hash`) implemented in `schema.prisma` with migration `20261220090000_session_integrity`, applied to the dev DB after disposable validation. Integration suite 2 suites / 9 tests PASS (`tenant-integrity`, `session-integrity`); API typecheck and build exit 0. M3 remains OPEN, so auth-attempt ledger/Migration C is still prohibited. **Increment B DONE (2026-12-20):** `tenants.status` (`tenant_status` enum `ACTIVE`/`SUSPENDED`, default `ACTIVE`) implemented per DATABASE-DESIGN §4.1 with migration `20261220091000_tenant_status`, validated on a disposable DB then applied to the dev DB. Integration suite 3 suites / 12 tests PASS; typecheck/build exit 0. **Increment C DONE (2026-12-20, core):** auth module implemented (`apps/api/src/modules/sys/auth/`) with `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`; mandatory canonical `company_code`, tenant-scoped email lookup, Argon2id + dummy verification, tenant/user status checked only after the password, JWT access (15 min), hashed opaque refresh tokens, rotation, 30-second grace, reuse detection with family revocation, immutable absolute expiry (30 days), sliding 7-day expiry. E2E 4 suites / 29 tests PASS; typecheck/build exit 0. Account-wide lockout is enforced by a clearly-marked **in-memory provisional gate** (no persistence, resets on restart) until M3 allows Migration C. Not yet implemented: web HttpOnly cookie + CSRF transport, IP throttling (D-046), functional unique index `(tenant_id, lower(email))` (D-041), change-password. Increment D remains blocked by M3.
- 2026-12-21: Auth MVP extended. Grace-window recovery now chains one rotation so a retrying client receives a usable refresh token (reuse detection outside grace unchanged; family revocation and absolute anchor preserved). Added `POST /auth/change-password` (D-034 family handling, D-022 policy), restricted forced-change tokens with `PasswordChangeRequiredGuard`, `/auth/me` employee identity + role permissions, and reusable `PermissionsGuard`/`@RequirePermissions`. Web cookie/CSRF transport, IP throttling, the functional email index, and EMP management endpoints remain. E2E 4 suites / 34 tests PASS; typecheck/build exit 0.
- 2026-12-21: EMP management MVP implemented: `POST/GET/GET{id}/PATCH /employees` with tenant scoping, permission enforcement (`employee:manage`; `employee:read:own` with self/team detail scoping and no Manager list per D-031), cursor pagination and filters, same-tenant reference and manager-cycle validation, status deactivation (rehire blocked pending the deferred matrix), and minimal audit rows. `AuthModule` exports its guards and `JwtModule`. E2E 5 suites / 42 tests PASS; typecheck/build exit 0. No schema or migration change.
- 2026-12-21 (batch): account provisioning (`POST /employees/{id}/account`, `user:provision`, forced-change flow verified end-to-end), emergency-contact CRUD with self/tenant scoping and primary handling, functional unique index `(tenant_id, lower(email))` (migration `20261221090000_users_email_functional_unique`), admin password reset (`POST /users/{userId}/password-reset`, `user:manage`), and provisional in-memory IP throttling (D-046; IPv6 /64, `TRUST_PROXY` default off, independent of the account gate). E2E 6 suites / 48 tests PASS; typecheck/build exit 0; Prisma valid; 6 migrations up to date. D-050 explicit transport is now implemented: web uses the HttpOnly refresh cookie with Origin/Referer + double-submit CSRF; mobile/API use the JSON body.
- 2026-12-21 (batch 2): Registered D-050–D-052; corrected the stale M2 note; registered `AUTH_ATTEMPT_IN_PROGRESS` (409) in API-CONTRACT/OpenAPI/V4; added and applied the emergency-contact partial unique index (7 migrations); implemented explicit transport selection. E2E 6 suites / 51 tests PASS; typecheck/build PASS; Prisma valid. Migration C and durable IP throttling were still pending at that point.
- 2026-12-22: D-053/D-054 registered. **Migration C implemented:** `auth_attempts`/`auth_attempt_events` with nullable tenant FKs (D-051), versioned HMAC identity keys with rotation-preserving lookup (D-053), durable account-wide lockout and the 409 active-attempt lease replacing the in-memory gate. **Durable IP throttling implemented:** `ip_rate_limits` with HMAC `/64` buckets replacing the in-memory throttle (D-054). E2E 7 suites / 59 tests PASS; typecheck/build PASS; Prisma valid; 9 migrations applied with no drift. M3 implementation verified; the 409 code is registered and its behavior is tested at service level (the HTTP 409 path is not deterministically exercised).

## Final report
Pending.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]], [[DECISION-REGISTER]].
