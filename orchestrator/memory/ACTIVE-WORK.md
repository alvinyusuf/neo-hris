---
id: ACTIVE-WORK
type: persistent-memory
status: draft
owner: orchestrator
created: 2026-12-17
updated: 2027-01-02
tags: [active-work, memory]
---

# Active Work

## Web layout revision

UX-04F awaits visual feedback on the full layout revision described in [[TASK-UX-004#Web layout revision]].

## 2027-01-02 - UX-04 web palette

UX-04F visual acceptance remains pending. Review the updated web colors against [[TASK-UX-004#Web palette]].

## Product Experience Refinement

| Task | Status | Next action |
|---|---|---|
| [[TASK-PRODUCT-001]] and TASK-PRODUCT-001b | DONE | Founder closed both batches. PR #3 merged and exact-SHA main CI passed. See [[TASK-PRODUCT-002#Baseline dan kontinuitas]]. |
| [[TASK-PRODUCT-002]] | DONE | Founder accepted the working masters and V0.2 baseline. PR #4 merged and exact-SHA main CI passed. |
| [[TASK-UX-001]] | DONE | Founder accepted the Web parity baseline and PR #5 merged with exact-SHA main CI green. |
| [[TASK-UX-002]] | DONE | Founder accepted the Mobile ESS baseline. Integrated through PR #6 with exact-SHA main CI green. |
| [[TASK-UX-003]] | DONE | D-071 accepts the Web foundation. PR #7 merged and exact-SHA main CI passed. |
| [[TASK-UX-004]] | REVIEW | UX-04A–E verified. Founder visual acceptance PENDING at UX-04F. |
| [[NEORA-DESIGN-VALIDATION#Final QA & Accessibility Acceptance|Final QA & Accessibility Acceptance]] | BACKLOG | QA owns NDS-V03 manual verification (NOT RUN) after redesigned pages are implemented. |

## Closed stabilization work (2026-12-30)

| Task | Status | Next action |
|---|---|---|
| [[TASK-QA-001]] | DONE | Founder-approved controlled demo RC. Exact-SHA CI 4/4 passed at `f903d93`. See [[TASK-QA-001#Founder acceptance and final CI gate]]. |
| [[TASK-UAT-001]] | DONE | Preserve the completed correlated acceptance record and its database. |

## Historical Slice 1 work (2026-12-19)

The following task statuses and next actions describe the earlier checkpoint.

## Active tasks
| Task ID | Objective | Status | Owner | Blocker | Next action | Source |
|---|---|---|---|---|---|---|
| TASK-DB-001 | PostgreSQL and Prisma baseline | DONE | be | None | Migration applied and verified 2026-12-18 | [[TASK-DB-001]] |
| TASK-DB-002 | Tenant integrity foundation (8 tenant FKs) | DONE | orchestrator | None | Gate 3 complete: schema + two migrations, 8/8 tenant FKs validated on dev DB, AC-TEN-01…11 PASS, QA/Reviewer APPROVED (0 Critical/High) | [[TASK-DB-002]] |
| TASK-SYS-001 | Authentication implementation | BLOCKED | be | Founder authorization for implementation pending; Option B contract decisions pending | Wait for founder decisions and explicit authorization; then implement AC-SYS-AUTH-01…18 | [[TASK-SYS-001]] |
| TASK-REV-001 | Independent Slice 1 review | BLOCKED | reviewer | TASK-QA-001 not complete | Read-only review of QA evidence when available | [[TASK-REV-001]] |

## Milestones and gates
- **TASK-SLICE-000** — Slice 1 authorization gate (founder approval of the slice and SYS defaults). Satisfied by D-027 and D-032. This is a milestone, not an executable task; no task record exists or is needed.

Founder decisions D-025–D-037 registered 2026-12-18. QA designed 303 MVP test scenarios, 0 duplicate definitions, 0 orphan IDs, none executed. Final auth review: 0 Critical/High; residual Low documentation items.

## Notes
- TASK-SLICE-001 was an umbrella grouping for the Slice 1 scaffold and SYS/EMP foundation; retired 2026-12-18. Work is now carried by TASK-SCAF-001, TASK-DB-001, TASK-DB-002, TASK-SYS-001…004, TASK-EMP-001, TASK-WEB-001/002, TASK-QA-001, and TASK-REV-001.
- TASK-DB-002 is DONE (2026-12-18): Gate 1 documentation, Gate 2 validation, and Gate 3 implementation. D-035 registered the narrow baseline and D-036 the validation authorization. Gate 3 added the eight tenant relations, two migrations, and an integration suite; the development database has 8/8 validated tenant FKs. Pre-application QA and Reviewer both APPROVED with zero Critical/High. Gate 3 authorization is registered as D-037. It does not block TASK-SYS-001.
- Slice 1 scaffolding is authorized (D-027) and the Node scaffold exists. PostgreSQL 16 is running via Docker Compose with the initial migration applied; SYS-001 remains blocked on founder contract decisions and explicit implementation authorization.
- TASK-SYS-001 (2026-12-19): Option B (distinct per-tenant credentials) is the founder-approved architectural direction. Founder explicitly approved FF-05 Option A, `company_code` as canonical login identity, application email normalization with functional unique index `(tenant_id, lower(email))`, SYS-001 ownership of `tenants.status`/`auth_attempts`, and the auth dependencies. All FF-02 through FF-12 option choices are now explicitly approved by the founder (2026-12-19): mandatory code with transition, immutable stored code with input-only aliases, 30-day retention + CLI/scheduler, admin unlock for lockout DoS, 100/15-min coarse IP cap, IPv6 /64, and TOST with a provisional ±5 ms margin. D-019 is unchanged; its amendment is a final draft pending separate approval. D-038–D-048 are now registered after founder verification (2026-12-19). TASK-SYS-001 remains BLOCKED pending final contract consistency and Prisma self-relation verification. Strict account-wide lockout remains mandatory; C5 and SYS1-FD-19/20/21 are not approved. See [[SYS001-FOUNDER-DECISION-RECONCILIATION]]. Implementation has NOT started; TASK-SYS-001 remains BLOCKED.
- Technical documents are `draft`/`proposed` until reviewed and approved.

## Rules
- Keep only active or immediately actionable tasks here.
- Substantial work gets a task record from [[TEMPLATE-TASK]].
- Status values: `BACKLOG`, `READY`, `IN_PROGRESS`, `REVIEW`, `BLOCKED`, `DONE`.
- Move completed detail to task records/issues; do not accumulate finished work here.
- Link each task to its canonical record.

## Change history

| Date | Change | Author |
|---|---|---|
| 2027-01-02 | Recorded the UX-04 web palette, full layout revision and verification. | orchestrator |
| 2026-12-30 | Added the product identity review gate. | orchestrator |
| 2026-12-30 | Updated the task to reflect the founder push and pending final closure. | orchestrator |
| 2026-12-31 | Recorded founder closure of TASK-PRODUCT-001 and TASK-PRODUCT-001b. | orchestrator |
| 2026-12-31 | Reconciled PR #3 integration and recorded the brand foundation review gate. | orchestrator |
| 2026-12-31 | Recorded asset receipt and the founder acceptance gate. | orchestrator |
| 2026-12-31 | Recorded founder acceptance and closed TASK-PRODUCT-002. | orchestrator |
| 2026-12-31 | Recorded PR #4 integration and the UX-01A review gate. | orchestrator |
| 2026-12-31 | Recorded founder acceptance and closed UX-01A. | orchestrator |
| 2026-12-31 | Reconciled PR #5 integration and recorded the UX-01B review gate. | orchestrator |
| 2026-12-31 | Recorded founder acceptance and closed UX-01B. | orchestrator |
| 2026-12-31 | Reconciled PR #6 integration and recorded the UX-02 Figma authoring blocker. | orchestrator |
| 2026-12-31 | Separated specification review from the Figma authoring gate. | orchestrator |
| 2026-12-31 | Recorded UX-02.1 closure and the founder-operated preflight gate. | orchestrator |
| 2026-12-31 | Opened the authorized Web implementation and retired UX-02.2. | orchestrator |
| 2026-12-31 | Reconciled visual acceptance, passing regression and the remaining screen-reader gate. | orchestrator |
| 2026-12-31 | Closed TASK-UX-003 and assigned the manual accessibility verification to QA. | orchestrator |
| 2027-01-01 | Recorded PR #7 integration and Dashboard redesign progress. | orchestrator |
