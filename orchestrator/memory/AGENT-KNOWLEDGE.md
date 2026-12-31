---
id: AGENT-KNOWLEDGE
type: persistent-memory
status: draft
owner: orchestrator
updated: 2026-12-30
tags: [agent-knowledge, memory]
---

# Shared Agent Knowledge

## Post-merge QA and review (2026-12-23)

- Preserve the completed [[TASK-UAT-001]] database. Run fresh migration replay and regression on an explicitly designated isolated database.
- Record designed scenario counts, local suite execution and remote CI outcomes separately. The previous Android forced-password-change UAT applies to the recorded device and build.
- Use D-049 in [[DECISION-REGISTER]] for mandatory `company_code` and the approved malformed and missing input mappings.
- A local workspace may already have generated Prisma artifacts. The merged clean-checkout CI failure and follow-up are in [[TASK-QA-001#Post-merge CI evidence]].

Store stable role-specific discoveries that help future sessions. Each entry needs evidence and a status. This does not replace agent role definitions.

## Product identity (verified)

- Apply D-059 terminology using [[NEORA-PRODUCT-IDENTITY]]. Preserve technical identifiers, requirements, permissions and evidence. Branding and sequencing proposals require founder approval.

## PM
No validated project-specific notes yet.
## BA
No validated project-specific notes yet.
## SA
- ADR-004 is the canonical SYS parameter register; "adopted default" is not founder approval. Evidence: [[ADR-004-sys-security-parameters]].
- SYS-001 identity uses Option B (`(tenant_id, normalized_email)`, mandatory canonical `company_code`). D-019 Amendment V4 is conditional approval only; its audit has 0 High and 5 open Mediums. Evidence: [[SYS001-D019-AMENDMENT-PROPOSAL-V4]], [[SYS001-D019-AMENDMENT-V4-AUDIT]], D-038–D-048.
- The Prisma composite self-relation was validated on a temporary schema copy; `ON DELETE SET NULL (column list)` was runtime-verified on a disposable PostgreSQL 16 database. Prisma drift against migrations remains NOT VERIFIED. Evidence: [[SYS001-SESSION-SELFREL-VERIFICATION]].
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
- Repository state changes between sessions: always re-run `git rev-parse HEAD` and `git status` before reporting a baseline. On 2026-12-19 HEAD advanced from `5b40a8d` to `4b172a0` while earlier memory still said `5b40a8d`. Evidence: this synchronization audit.
- C5 origin-scoped lockout was rejected by the founder; do not revive it without a requirement change. Evidence: [[SYS001-C5-ALTERNATIVE-DISPOSITION]].
- Adding an agent requires both its definition file and an allow entry in the orchestrator's subagent permissions; otherwise invocation is rejected. Evidence: initialization session 2026-12-17 (permission.rejected, then success after the permission edit).

## Entry format
- **Date / status:** YYYY-MM-DD / proposed or verified
- **Knowledge:** concise reusable fact or convention
- **Scope:** applicable agent(s) and modules
- **Evidence:** task, code, test, ADR, or approved document

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Recorded shared guidance for applying D-059. | orchestrator |
