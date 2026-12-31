---
updated: 2026-12-30
id: MEMORY-README
type: operating-guide
status: approved
owner: orchestrator
tags: [memory, continuity, agents]
---

# Persistent Agent Memory

This folder is the repository-backed shared memory for Neora. It lets a fresh OpenCode session or another specialist recover verified project context without relying on chat history.

| File | Purpose | Owner |
|---|---|---|
| [[PROJECT-CONTEXT]] | Stable project facts, goals, constraints | Orchestrator |
| [[CURRENT-STATE]] | Verified implementation/documentation snapshot | Orchestrator |
| [[ACTIVE-WORK]] | Active tasks, status, blockers, next actions | Orchestrator |
| [[LESSONS-LEARNED]] | Validated reusable lessons | Orchestrator |
| [[KNOWN-ISSUES]] | Open defects, risks, investigations | Orchestrator |
| [[AGENT-HANDOFF]] | Latest actionable cross-session handoff | Orchestrator |
| [[AGENT-KNOWLEDGE]] | Stable role-specific discoveries | Orchestrator |
| [[MEMORY-CHANGELOG]] | Material memory update history | Orchestrator |

## Rules
1. Follow [[MEMORY-PROTOCOL]] before changing memory.
2. Keep entries concise, factual, dated, and linked to source docs, tasks, commits, or test evidence.
3. Distinguish `verified`, `proposed`, `unverified`, and `unknown`.
4. Do not copy full specs, code, chat transcripts, or command logs into memory.
5. Never store credentials, tokens, secrets, production personal data, or unnecessary sensitive information.
6. Keep one canonical owner for each fact; link rather than duplicate.
7. Handoff is the latest snapshot, not a replacement for task history, ADRs, or Git.
8. Specialists propose updates; orchestrator verifies and consolidates shared memory.
9. Update YAML `updated` and changelog for material changes.
10. Do not manufacture updates when nothing durable changed.

A new agent reads `PROJECT-CONTEXT`, `CURRENT-STATE`, `ACTIVE-WORK`, `KNOWN-ISSUES`, and `AGENT-HANDOFF`, then loads task-specific lessons and agent knowledge.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Applied the approved product name. | orchestrator |
