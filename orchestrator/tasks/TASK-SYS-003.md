---
id: TASK-SYS-003
type: task
status: review
owner: be
created: 2026-12-18
updated: 2026-12-18
priority: high
tags: [hris, task, sys, rbac]
---

# TASK-SYS-003 — Authorization

## Objective
Implement the permission catalog, guard, and scope checks for the four MVP roles.

## Context and source documents
[[PERMISSION-MATRIX]], [[SRS-EMPLOYEE]], [[API-CONTRACT]] §7, [[DECISION-REGISTER]] D-005/D-015/D-029.

## Scope
`@RequirePermission` guard; role→permission map; service-level object scope (`employee:manage`, `employee:read:own`, `employee:read:team`, `user:provision`, `user:manage`, work-location identity/policy split); no self-approval. Provisioning endpoint implementation is owned by [[TASK-EMP-001]]; this task owns only the permission catalog/guard.

## Exclusions
Authentication (SYS-001), tenant context (SYS-002), audit (SYS-004).

## Dependencies
TASK-SYS-002.

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| be | Guard + policy service + tests | Implementation |
| ba | Permission semantics | Validation |
| qa | Role-negative matrix | Evidence |

## Acceptance criteria
- [ ] Four-role matrix enforced.
- [ ] `user:provision` is Employee-only and does not grant `user:manage`.
- [ ] Manager cannot list employees; direct-report detail only.
- [ ] IDOR tests fail closed.

## Files expected to change
`apps/api/src/modules/sys/authz/**`, `apps/api/src/common/guards/**`, tests.

## Verification plan
Role × endpoint matrix; cross-tenant; self/team scope.

## Decisions / assumptions
D-029/D-031 govern provisioning and Manager scope.

## Progress log
- 2026-12-18: Task record created.
- 2026-12-22: Centralized `PERMISSIONS` catalog, role map built from the catalog, and `PermissionsGuard` made deny-by-default (a guarded route without permission metadata is rejected). Existing four-role behavior is preserved across the full E2E suite. Independent role-matrix QA/reviewer pending.

## Final report
Pending.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]].
