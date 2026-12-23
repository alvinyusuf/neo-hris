---
id: TASK-DB-001
type: task
status: done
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
- [x] PostgreSQL 16 starts.
- [x] Prisma connects.
- [x] Initial migration applies.
- [x] Tables match the schema.

## Blockers
None (resolved 2026-12-18). Residual session-schema gaps are tracked under TASK-SYS-001/KI-013.

## Files expected to change
`apps/api/prisma/migrations/**`, `.env` (local only, never committed).

## Verification plan
`prisma migrate status`; `psql \dt`; integration connection test.

## Decisions / assumptions
No alternative database will be substituted for PostgreSQL.

## Progress log
- 2026-12-18: Blocked; `P1001` when attempting migration.
- 2026-12-18: UNBLOCKED. Docker daemon available; PostgreSQL 16.16 started; migration `20261218081733_init` applied; 9 application tables and 7 composite tenant FKs verified.
- 2026-12-18: QA independently verified compose health, PostgreSQL 16.16, migration history, 9 tables, 7 composite tenant FKs, and the required unique indexes.

## Final report
DONE 2026-12-18. Residual schema gap (`sessions.refresh_token_hash` unique; `absolute_expires_at`/`rotated_at`) belongs to TASK-SYS-001 implementation.

## Related documents
[[TASK-SYS-001]], [[DEVELOPMENT]].
