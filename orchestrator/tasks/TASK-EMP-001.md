---
id: TASK-EMP-001
type: task
status: backlog
owner: be
created: 2026-12-18
updated: 2026-12-18
priority: high
tags: [hris, task, emp]
---

# TASK-EMP-001 — Employee CRUD

## Objective
Implement tenant-scoped employee identity CRUD without hard delete.

## Context and source documents
[[SRS-EMPLOYEE]], [[API-CONTRACT]] EMP sections, [[DATABASE-DESIGN]] §4.8, [[BACKEND-ARCHITECTURE]] §5.6, [[PERMISSION-MATRIX]].

## Scope
Create/list/detail/update/status; five-value status with create restrictions; required `employee_no`, `full_name`, `join_date`; optional contact/org/manager; cursor pagination, search/filter; manager/self scope; audit events; Employee account provisioning (`POST /employees/{id}/account`, `user:provision`, Employee role only) as the single owner.

## Exclusions
Complex transitions/rehire (D-030), Manager list (D-031).

## Dependencies
TASK-SYS-003, TASK-SYS-004.

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| be | Domain + repository + tests | CRUD implementation |
| sa | Contract validation | Review |
| qa | Integration/negative tests | Evidence |

## Acceptance criteria
- [ ] AC-EMP-001…027 pass.
- [ ] AC-EMP-API-001…018 pass.
- [ ] AC-EMP-BE-001…020 pass.
- [ ] No `DELETE /employees/{id}`.
- [ ] Duplicate 409; semantic 422; malformed 400; cross-tenant path 404.

## Files expected to change
`apps/api/src/modules/emp/**`, Prisma employee models, tests.

## Verification plan
Real-PostgreSQL integration; tenant/role/manager/self negatives; pagination.

## Decisions / assumptions
Canonical field names and statuses per API-CONTRACT.

## Progress log
- 2026-12-18: Task record created.

## Final report
Pending.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]].
