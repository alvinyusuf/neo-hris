---
id: KNOWN-ISSUES
type: persistent-memory
status: draft
owner: orchestrator
updated: 2026-12-17
tags: [issues, risks, memory]
---

# Known Issues and Open Investigations

A concise index of unresolved issues. Detailed issue/task records remain the source of truth.

## Open items
| ID | Type | Summary | Severity | Status | Owner | Next action | Source |
|---|---|---|---|---|---|---|---|
| KI-001 | Documentation inconsistency | `HRIS-basic-knowledge` still lists 5 roles while the MVP uses 4 (Super Admin deferred) | Low | Open | PM/BA | Reconcile the product document with D-005 | [[HRIS-basic-knowledge]] |
| KI-002 | Approval pending | SYS auth/tenant/audit defaults are recorded in ADR-004; founder approval and legal verification for retention remain pending | Medium | In review | founder/orchestrator | Confirm defaults; verify retention legally | [[ADR-004-sys-security-parameters]] |
| KI-003 | API contract gap | Contract TODOs: employee field set, permission naming, status enums, pagination details | Medium | Open | SA/BA | Resolve before module implementation | [[API-CONTRACT]] |
| KI-004 | Requirements gap | Attendance/leave open questions (OQ-ATT/LEV) remain | Medium | Open | BA/founder | Resolve before implementing dependent behavior | [[SRS-ATTENDANCE]] |
| KI-005 | Review reconciliation | Final re-verification complete: H-1 resolved, no High findings remain; residual Low items only | Low | In review | orchestrator | Optional cleanup of metadata and `sessions.ip_address` consistency | [[AGENT-HANDOFF]] |
| KI-008 | Privacy consistency | `sessions.ip_address` stores a raw IP while audit stores `ip_hash` | Low | Open | SA | Decide hashing/retention for session IPs | [[DATABASE-DESIGN]] |
| KI-006 | Security contract conflict | Temporary-password delivery reconciled and independently verified (admin-supplied, 204, never returned/logged) | High | Resolved | SA/BE | None | [[AUTHENTICATION-ARCHITECTURE]] |
| KI-007 | Business rule conflict | Pending release on rejection/cancellation reconciled and independently verified in SRS, backend, and database docs | High | Resolved | BA/BE/SA | None | [[SRS-LEAVE]] |

## Rules
- Include only verified issues, risks, or explicit documentation gaps.
- Do not mark defects fixed without test/evidence.
- Link to detailed issue/task and relevant code/test evidence.
- Resolve this index only after the canonical issue/task record is updated.
