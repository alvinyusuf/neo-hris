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
- ADR-004 is the canonical SYS parameter register; "adopted default" is not founder approval. Evidence: [[ADR-004-sys-security-parameters]].
- EMP canonical contract uses `employee_no`, a five-value status, and `users.employee_id` as the single account link. Evidence: [[DATABASE-DESIGN]] §4.8, [[API-CONTRACT]].
## FE
No validated project-specific notes yet.
## BE
- Audit rows use nullable `actor_user_id` + `actor_type` (`USER`/`SYSTEM`), `request_id`, `ip_hash`, and `metadata`. Evidence: [[DATABASE-DESIGN]] §4.4, [[ADR-004-sys-security-parameters]].
## QA
No validated project-specific notes yet.
## Reviewer
No validated project-specific notes yet.
## Mobile Engineer
- Flutter ESS owns the employee mobile experience only; Next.js web remains with FE. Evidence: D-010, [[DECISION-REGISTER]].
- Access token stays in memory; refresh token in platform secure storage. Evidence: D-008, [[AUTHENTICATION-ARCHITECTURE]].
- Single-flight refresh, forced-change blocks the shell, and the app never displays a temporary password. Evidence: [[MOBILE-ARCHITECTURE]], D-017/D-018.
## Orchestrator
- Child agents may have fresh context. Pass exact paths and required context in every delegation prompt. Evidence: [[ORCHESTRATOR]].
- Adding an agent requires both its definition file and an allow entry in the orchestrator's subagent permissions; otherwise invocation is rejected. Evidence: initialization session 2026-12-17 (permission.rejected, then success after the permission edit).

## Entry format
- **Date / status:** YYYY-MM-DD / proposed or verified
- **Knowledge:** concise reusable fact or convention
- **Scope:** applicable agent(s) and modules
- **Evidence:** task, code, test, ADR, or approved document
