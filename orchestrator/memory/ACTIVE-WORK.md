---
id: ACTIVE-WORK
type: persistent-memory
status: draft
owner: orchestrator
updated: 2026-12-18
tags: [active-work, memory]
---

# Active Work

## Active tasks
| Task ID | Objective | Status | Owner | Blocker | Next action | Source |
|---|---|---|---|---|---|---|
| TASK-SLICE-001 | Slice 1 scaffold and SYS/EMP foundation | REVIEW | orchestrator | PostgreSQL/Docker unavailable; Flutter SDK absent | Scaffold verified for Node; close DB/mobile acceptance when the environment is available | [[SLICE-001-SYS-EMP-WEB]] |
| TASK-DB-001 | PostgreSQL and Prisma baseline | BLOCKED | be | Docker daemon not running (KI-011); no local PostgreSQL; no `.env` | Start Docker/PostgreSQL, create `.env`, run the initial migration | [[TASK-DB-001]] |
| TASK-SYS-001 | Authentication implementation | BLOCKED | be | PostgreSQL unavailable for integration evidence | Run DB integration tests when available; unit/contract work only with explicit founder authorization | [[TASK-SYS-001]] |

Founder decisions D-025–D-034 registered 2026-12-18. QA designed 301 MVP test scenarios, 0 traceability orphans, none executed. Final auth review: 0 Critical/High; residual Medium (duplicate D-034 row in TEST-STRATEGY) and Low items.

## Notes
- Slice 1 scaffolding is authorized (D-027) and the Node scaffold exists; SYS-001 implementation is blocked on PostgreSQL for integration evidence.
- Technical documents are `draft`/`proposed` until reviewed and approved.

## Rules
- Keep only active or immediately actionable tasks here.
- Substantial work gets a task record from [[TEMPLATE-TASK]].
- Status values: `BACKLOG`, `READY`, `IN_PROGRESS`, `REVIEW`, `BLOCKED`, `DONE`.
- Move completed detail to task records/issues; do not accumulate finished work here.
- Link each task to its canonical record.
