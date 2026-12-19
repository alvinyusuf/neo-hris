---
id: TASK-SYS-001
type: task
status: blocked
owner: be
created: 2026-12-18
updated: 2026-12-19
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

## Final report
Pending.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]], [[DECISION-REGISTER]].
