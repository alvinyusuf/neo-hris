---
id: TASK-WEB-002
type: task
status: backlog
owner: fe
created: 2026-12-18
updated: 2026-12-18
priority: high
tags: [hris, task, web, emp]
---

# TASK-WEB-002 — Employee Management UI

## Objective
Implement the web employee list/detail/create/edit/status pages and the UI for account provisioning. The provisioning endpoint is owned by TASK-EMP-001; this task does not own the backend capability.

## Context and source documents
[[FRONTEND-ARCHITECTURE]] §6.1, [[SRS-EMPLOYEE]], [[API-CONTRACT]] EMP sections, [[PERMISSION-MATRIX]].

## Scope
List with search/filter/cursor; detail; create/edit forms; status change with deferral messaging; UI for Employee account provisioning owned by [[TASK-EMP-001]] (`user:provision`, fixed Employee role, email + temporary password) without owning the backend endpoint; Manager detail-only; 400/403/404/409/422/429 mapping; four UI states.

## Exclusions
Web ESS self-service, Manager list, complex lifecycle/rehire.

## Dependencies
TASK-EMP-001, TASK-WEB-001.

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| fe | Pages + forms + tests | Implementation |
| ba | Field/permission semantics | Validation |
| qa | E2E | Evidence |

## Acceptance criteria
- [ ] Employee CRUD UI matches the contract.
- [ ] Provisioning is gated by `user:provision`; role fixed to Employee; no password displayed.
- [ ] Manager has no employee list.
- [ ] No business rules duplicated in the UI.

## Files expected to change
`apps/web/app/(app)/employees/**`, `apps/web/lib/**`, tests.

## Verification plan
Component tests; E2E for login → employee → provision.

## Decisions / assumptions
D-029/D-030/D-031 govern scope.

## Progress log
- 2026-12-18: Task record created.
- 2026-12-18: Clarified that this task builds only the provisioning UI; the backend provisioning endpoint is owned by TASK-EMP-001.

## Final report
Pending.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]].
