---
id: ORCHESTRATION-PROTOCOL
type: operating-guide
status: approved
owner: orchestrator
tags: [hris]
updated: 2026-12-31
---

# HRIS Multi-Agent Orchestration Protocol

## 1. Model
One primary `orchestrator` coordinates specialist OpenCode subagents. Each subagent may have a fresh child-session context; every delegation prompt must include required context and exact document paths. Shared knowledge lives in the repository, not assumed agent memory. See [[MEMORY-PROTOCOL]].

## 2. Context loading

Neora is the HRIS product owned by NEOPRISM. See [[NEORA-PRODUCT-IDENTITY]] for terminology, technical identifiers and historical references.
At every fresh session/task start: read root `AGENTS.md`, this protocol, `docs/00-knowledge/INDEX.md`, `orchestrator/memory/README.md`, and `PROJECT-CONTEXT.md`, `CURRENT-STATE.md`, `ACTIVE-WORK.md`, `KNOWN-ISSUES.md`, `AGENT-HANDOFF.md`. Read relevant lessons and agent knowledge, then controlling source docs. Inspect Git status and actual repository state. If memory conflicts with source-of-truth docs or code evidence, verify and reconcile it; do not blindly trust stale memory.

## 3. Lifecycle
`BACKLOG → READY → IN_PROGRESS → REVIEW → BLOCKED / DONE`. DONE requires implementation, QA, review, documentation, and memory/handoff obligations.

## 4. Standard feature workflow
1. Orchestrator classifies request and checks MVP boundary.
2. PM validates product impact and priority when needed.
3. BA creates/updates BRD, SRS, user stories, acceptance criteria.
4. SA creates/updates architecture, database, API, security design, ADRs.
5. Founder approves decisions requiring approval.
6. FE/BE/mobile-engineer implement against approved contracts; parallelize only after contracts stabilize.
7. QA tests and reports evidence.
8. Reviewer performs independent read-only review.
9. Orchestrator reconciles findings, updates docs/index, consolidates memory, writes handoff, and reports.

## 5. Workflows by task
| Task | Required flow |
|---|---|
| New feature | PM (if scope) → BA → SA → FE/BE → QA → Reviewer → memory consolidation |
| Bug | Orchestrator reproduction → developer → QA → Reviewer → issue/memory update |
| API change | BA (if behavior changes) → SA → BE + affected FE → QA → Reviewer |
| Database change | BA (if business semantics) → SA → BE → QA migration checks → Reviewer |
| UI-only | BA if behavior unclear → FE → QA → Reviewer |
| UI/UX redesign | UI/UX designer audits and prototypes → review design with founder → FE or mobile-engineer implements → QA → Reviewer |
| Product discovery | PM → BA → founder decision → decision register |
| Architecture change | SA → founder approval → developers → QA → ADR/memory update |
| Documentation only | Responsible agent → Reviewer → index/memory check |
| Release readiness | QA → Reviewer/security review → founder approval → state/handoff update |

## 6. Delegation prompt contract
Every subagent prompt includes task ID/objective, scope/exclusions, source docs/headings, relevant memory paths, implementation paths, templates, approved constraints, allowed files, acceptance criteria, and instruction to report assumptions/conflicts/blockers/evidence/proposed memory updates. Never assume child sessions inherit parent chat context.

## 7. Parallel work
Parallel FE/BE/mobile work is allowed only after API schemas/error semantics, business rules, data ownership, and integration boundaries are stable and both agents receive the same contract version and relevant memory context. Avoid concurrent edits to the same file. Specialists propose shared-memory changes; orchestrator consolidates.

## 8. Decision gates
Stop and ask founder when scope expands, sources conflict, behavior is undefined, migration may transform/lose data, security/privacy trade-offs arise, or stack/cost/architecture changes.

## 9. Documentation updates
Use `docs/99-templates/`; update frontmatter/status/date; link parent/child/related docs; update `INDEX.md`; record durable decisions in decision register and ADRs. Do not duplicate source-of-truth content.

## 10. Persistent memory lifecycle
Follow [[MEMORY-PROTOCOL]]. At session start, load continuity files and verify against Git/repository state. During work, record durable facts/decisions/issues in canonical docs and task records. Before handoff, collect agent reports; update authoritative docs first; consolidate CURRENT-STATE, ACTIVE-WORK, KNOWN-ISSUES, lessons, and agent knowledge; write AGENT-HANDOFF last; update MEMORY-CHANGELOG for material changes. If nothing durable changed, say so instead of manufacturing updates.

## 11. Completion report
Include objective, agents actually invoked and their results, changed files, commands/tests and observed outputs, reviewer findings, unresolved decisions, risks, final status, and memory files updated (or why none were needed).

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Linked shared identity guidance for all delegations. | orchestrator |
| 2026-12-31 | Applied the D-070 code-first workflow to UI/UX execution. | orchestrator |
