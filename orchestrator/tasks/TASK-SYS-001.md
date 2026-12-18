---
id: TASK-SYS-001
type: task
status: blocked
owner: be
created: 2026-12-18
updated: 2026-12-18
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

## Final report
Pending.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]], [[DECISION-REGISTER]].
