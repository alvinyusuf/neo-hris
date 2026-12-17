---
id: MEMORY-PROTOCOL
type: workflow
status: approved
owner: orchestrator
updated: 2026-12-17
tags: [memory, workflow, handoff]
---

# Persistent Memory Protocol

The repository is the durable shared memory for all sessions and agents. Chat history or hidden model memory is not dependable project storage.

## 1. Canonical storage
| Information | Canonical location |
|---|---|
| Product vision / MVP | `docs/01-product/` |
| Business behavior / acceptance criteria | `docs/02-business/` |
| Architecture / database / API / security | `docs/03-architecture/` |
| Decisions | `DECISION-REGISTER.md` and ADRs |
| Task detail and execution | Task document / issue / PR |
| Verified current snapshot | `orchestrator/memory/CURRENT-STATE.md` |
| Active tasks | `orchestrator/memory/ACTIVE-WORK.md` |
| Reusable lessons | `orchestrator/memory/LESSONS-LEARNED.md` |
| Open issue index | `orchestrator/memory/KNOWN-ISSUES.md` |
| Latest handoff | `orchestrator/memory/AGENT-HANDOFF.md` |
| Role-specific discoveries | `orchestrator/memory/AGENT-KNOWLEDGE.md` |

Do not copy detailed specifications into memory snapshots. Link to canonical documents.

## 2. Session start — mandatory
1. Read `AGENTS.md`, `orchestrator/ORCHESTRATOR.md`, and `docs/00-knowledge/INDEX.md`.
2. Read `orchestrator/memory/README.md`.
3. Read `PROJECT-CONTEXT.md`, `CURRENT-STATE.md`, `ACTIVE-WORK.md`, `KNOWN-ISSUES.md`, and `AGENT-HANDOFF.md`.
4. Read relevant sections of `LESSONS-LEARNED.md` and `AGENT-KNOWLEDGE.md`.
5. Inspect actual Git status, branch, relevant recent changes, files, migrations, and test configuration.
6. Reconcile stale snapshots before relying on them. Record what was checked and what remains unknown.

For subagents, the orchestrator must include exact memory paths and task-specific facts in each delegation prompt. Child agents must load the named files where repository access permits. Never assume parent chat context is inherited.

## 3. During work
- Keep detailed progress in task records, not memory snapshots.
- Put durable decisions in the decision register/ADR; put requirements in BRD/SRS; put architecture in architecture docs.
- Add verified defects/risks to their detailed issue/task record and index them in KNOWN-ISSUES.
- Propose reusable lessons only after validation by evidence.
- Mark uncertainty `unverified` or `proposed`; do not convert assumptions into facts.

## 4. Specialist handoff contract
Every specialist report ends with: completed work/files changed; commands and tests actually run/results; decisions vs assumptions; blockers/risks; proposed memory updates (or None); exact next action and receiving agent/context. Specialists do not rewrite global snapshots unless explicitly assigned. Orchestrator verifies and consolidates.

## 5. Session close / task boundary
1. Collect reports from all invoked agents; do not claim unreceived results.
2. Update canonical product/business/architecture/task docs first.
3. Update CURRENT-STATE from verified repository state.
4. Update ACTIVE-WORK and KNOWN-ISSUES from task/issue status.
5. Add only validated lessons to LESSONS-LEARNED / AGENT-KNOWLEDGE.
6. Update PROJECT-CONTEXT only when stable project facts or approved constraints change.
7. Write AGENT-HANDOFF last, including exact next steps and repo/test state.
8. Add a concise MEMORY-CHANGELOG entry for material updates.
9. Check wikilinks and INDEX when docs are added, renamed, or retired.

If no durable project change occurred, do not manufacture updates. State that no memory update was needed.

## 6. Quality and safety
- Use ISO dates; be concise and searchable.
- Link evidence: source docs, task IDs, issue IDs, commit hashes, test reports.
- Never invent implementation state, tests, approvals, agent activity, or commits.
- Never store secrets, tokens, passwords, production employee data, or raw private chat transcripts.
- Mark old decisions/lessons superseded rather than deleting history.
- Avoid duplicating facts; keep one canonical owner and link elsewhere.

## 7. Fresh-session recovery checklist
A session is ready only when it can answer: What is the product/MVP boundary? What is implemented and verified? What work is active/blocked/next? What issues affect this task? Which decisions/contracts govern it? What exact next action did the prior agent leave? If unknown, inspect or ask; do not guess.
