---
id: TASK-SCAF-001
type: task
status: done
owner: sa
created: 2026-12-18
updated: 2026-12-18
priority: high
tags: [hris, task, scaffold]
---

# TASK-SCAF-001 — Monorepo Scaffold

## Objective
Create the Slice 1 monorepo skeleton and tooling.

## Context and source documents
[[SLICE-001-SYS-EMP-WEB]], [[SYSTEM-ARCHITECTURE]], [[DEVELOPMENT]].

## Scope
Root pnpm workspace, `apps/api`, `apps/web`, `apps/mobile`, `packages/shared`, CI workflow, `.env.example`, development documentation.

## Exclusions
Database migration ([[TASK-DB-001]]), feature implementation, mobile runtime verification (Flutter SDK absent).

## Dependencies
None.

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| sa | Root workspace, shared, CI, docs | Tooling |
| be | API scaffold | NestJS app |
| fe | Web scaffold | Next.js app |
| mobile-engineer | Flutter skeleton | Dart project |

## Acceptance criteria
- [x] Workspace installs and Node packages typecheck/build.
- [x] CI workflow defined.
- [x] Environment documentation present, no secrets.
- [ ] Flutter analyze (blocked: SDK absent).

## Files expected to change
Root config, `apps/*`, `packages/shared`, `.github/workflows/ci.yml`, `DEVELOPMENT.md`.

## Verification plan
Independent QA scaffold report of 2026-12-18: 6 PASS, 1 PARTIAL, 3 BLOCKED.

## Decisions / assumptions
Scaffold is complete for Node apps; mobile and DB evidence are separate blockers.

## Progress log
- 2026-12-18: Scaffold created; typecheck, lint, and build pass; Prisma schema validates.

## Final report
DONE for the Node scaffold. Database and Flutter verification remain blocked in [[TASK-DB-001]] / KI-012.

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TASK-SYS-001]].
