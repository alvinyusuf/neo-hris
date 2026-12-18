---
id: TASK-SYS-002
type: task
status: backlog
owner: be
created: 2026-12-18
updated: 2026-12-18
priority: high
tags: [hris, task, sys, tenant]
---

# TASK-SYS-002 — Tenant Isolation

## Objective
Enforce tenant isolation in code for every tenant-owned query.

## Context and source documents
[[TENANT-ISOLATION-ARCHITECTURE]], [[ADR-002-tenant-isolation]], [[ADR-004-sys-security-parameters]] TEN-P-01…05, [[DATABASE-DESIGN]].

## Scope
Request-scoped tenant context from the principal (ALS); Prisma Client Extension with a default-deny tenant model registry; `findUnique` rewrite; nested-write validation; composite tenant FKs; raw-SQL policy; transaction ordering; two-tenant negative fixtures.

## Exclusions
RLS (deferred), schema/database-per-tenant.

## Dependencies
TASK-SYS-001.

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| be | Context + extension + tests | Implementation and negative suite |
| sa | Validate design | Review |

## Acceptance criteria
- [ ] AC-SYS-TEN-01…09 pass.
- [ ] Client tenant field → 400 TENANT_CONTEXT_FORBIDDEN.
- [ ] Cross-tenant resource → 404.
- [ ] Raw SQL cannot bypass the tenant predicate.

## Files expected to change
`apps/api/src/prisma/**`, `apps/api/src/common/tenant/**`, tests.

## Verification plan
Two-tenant fixture per endpoint; registry completeness test; raw-SQL review.

## Decisions / assumptions
Tenant is never accepted from body/query/header (D-009).

## Progress log
- 2026-12-18: Task record created; depends on SYS-001.

## Final report
Pending.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]].
