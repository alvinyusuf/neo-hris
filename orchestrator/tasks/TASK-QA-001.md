---
id: TASK-QA-001
type: task
status: backlog
owner: qa
created: 2026-12-18
updated: 2026-12-18
priority: high
tags: [hris, task, qa]
---

# TASK-QA-001 — Integration and Security Testing

## Objective
Execute the Slice 1 test suite against real PostgreSQL and report reproducible evidence.

## Context and source documents
[[TEST-STRATEGY]], [[SRS-EMPLOYEE]], [[SRS-ATTENDANCE]], [[SRS-LEAVE]], [[PERMISSION-MATRIX]], [[API-CONTRACT]].

## Scope
Integration harness with PostgreSQL; SYS auth/tenant/RBAC/audit cases; EMP CRUD; cross-tenant and role negatives; web E2E; contract drift. Record command, environment, date, result. Do not mark scenarios passed without execution.

## Exclusions
Attendance/Leave feature execution (not in Slice 1), Flutter device tests (blocked).

## Dependencies
TASK-EMP-001, TASK-WEB-002, Docker/PostgreSQL available.

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| qa | Harness + execution | Test report |
| reviewer | Independent verification | Findings |

## Acceptance criteria
- [ ] All Slice 1 happy-path and negative tests executed with recorded evidence.
- [ ] No Critical/High defect unresolved.
- [ ] Traceability SRS → AC → TC maintained.

## Files expected to change
`apps/api/test/**`, `apps/web/e2e/**`, `docs/05-quality` evidence records.

## Verification plan
Repeatable command documented; results attached.

## Decisions / assumptions
No claim of passing without observed output.

## Progress log
- 2026-12-18: Task record created; blocked until scaffold acceptance and Docker availability.

## Final report
Pending.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]].
