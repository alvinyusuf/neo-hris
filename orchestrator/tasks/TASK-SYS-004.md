---
id: TASK-SYS-004
type: task
status: review
owner: be
created: 2026-12-18
updated: 2026-12-18
priority: high
tags: [hris, task, sys, audit]
---

# TASK-SYS-004 — Audit Service

## Objective
Provide an append-only, tenant-attributed audit service with redaction and purge.

## Context and source documents
[[SECURITY-DESIGN]], [[ADR-004-sys-security-parameters]] AUD-P-01…04, [[DATABASE-DESIGN]] §4.4.

## Scope
Audit event schema (`actor_user_id` nullable + `actor_type`, action, entity, redacted before/after, `request_id`, `ip_hash`, `metadata`); principal attribution; append-only grants; 365-day configurable retention; idempotent purge job with SYSTEM actor and counts only.

## Exclusions
Audit-log UI (out of MVP).

## Dependencies
TASK-SYS-002.

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| be | Service + purge + tests | Implementation |
| sa | Schema/retention validation | Review |

## Acceptance criteria
- [ ] AC-SYS-AUD-01…08 pass.
- [ ] No tokens, passwords, precise coordinates, or unnecessary PII in payloads.
- [ ] Application role cannot UPDATE/DELETE audit rows.

## Files expected to change
`apps/api/src/modules/sys/audit/**`, `apps/api/src/common/audit/**`, tests.

## Verification plan
Integration tests for write/redaction/immutability/purge idempotency.

## Decisions / assumptions
D-026 approves 365-day demo retention with conditions; production needs legal review.

## Progress log
- 2026-12-18: Task record created.
- 2026-12-22: `AuditService` implemented (recursive sensitive-key redaction, transactional record, retention purge) and integrated into EMP, account provisioning, and admin password reset. New audit suite covers attribution/redaction, tenant scoping, transaction rollback, and purge. Append-only database grants remain a deployment concern. Independent QA/reviewer pending.

## Final report
Pending.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]].
