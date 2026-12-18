---
id: TASK-DB-001
type: task
status: blocked
owner: be
created: 2026-12-18
updated: 2026-12-18
priority: high
tags: [hris, task, database, prisma]
---

# TASK-DB-001 — PostgreSQL and Prisma Baseline

## Objective
Start PostgreSQL 16, connect Prisma, and apply the initial migration.

## Context and source documents
[[DATABASE-DESIGN]], [[ADR-004-sys-security-parameters]], `apps/api/prisma/schema.prisma`, `docker-compose.yml`, `DEVELOPMENT.md`.

## Scope
`docker compose up -d postgres`; `.env` with `DATABASE_URL`; `prisma migrate dev --name init`; table verification.

## Exclusions
Application feature code; production database operations.

## Dependencies
[[TASK-SCAF-001]].

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| be | Prisma migration and verification | Migration + table report |
| qa | Independent DB checks | Evidence |

## Acceptance criteria
- [x] Prisma schema validates.
- [ ] PostgreSQL 16 starts.
- [ ] Prisma connects.
- [ ] Initial migration applies.
- [ ] Tables match the schema.

## Blockers
Docker daemon not running (KI-011); no local PostgreSQL; no `.env` with `DATABASE_URL`.

## Files expected to change
`apps/api/prisma/migrations/**`, `.env` (local only, never committed).

## Verification plan
`prisma migrate status`; `psql \dt`; integration connection test.

## Decisions / assumptions
No alternative database will be substituted for PostgreSQL.

## Progress log
- 2026-12-18: Blocked; `P1001` when attempting migration.

## Final report
Pending environment unblock.

## Related documents
[[TASK-SYS-001]], [[DEVELOPMENT]].
