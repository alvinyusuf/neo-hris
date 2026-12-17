---
id: AGENT-KNOWLEDGE
type: persistent-memory
status: draft
owner: orchestrator
updated: 2026-12-17
tags: [agent-knowledge, memory]
---

# Shared Agent Knowledge

Store stable role-specific discoveries that help future sessions. Each entry needs evidence and a status. This does not replace agent role definitions.

## PM
No validated project-specific notes yet.
## BA
No validated project-specific notes yet.
## SA
No validated project-specific notes yet.
## FE
No validated project-specific notes yet.
## BE
No validated project-specific notes yet.
## QA
No validated project-specific notes yet.
## Reviewer
No validated project-specific notes yet.
## Orchestrator
- Child agents may have fresh context. Pass exact paths and required context in every delegation prompt. Evidence: [[ORCHESTRATOR]].

## Entry format
- **Date / status:** YYYY-MM-DD / proposed or verified
- **Knowledge:** concise reusable fact or convention
- **Scope:** applicable agent(s) and modules
- **Evidence:** task, code, test, ADR, or approved document
