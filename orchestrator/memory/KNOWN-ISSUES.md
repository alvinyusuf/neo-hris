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
| KI-001 | Documentation inconsistency | RESOLVED 2026-12-18: `HRIS-basic-knowledge` v0.4 lists the four MVP roles and marks Super Admin as a deferred platform role | Low | Resolved | PM | None | [[HRIS-basic-knowledge]] |
| KI-002 | Approval pending | AUD-P-04 demo retention (365 days) approved with conditions (D-026); production retention needs legal verification; founder approval of the technical documentation set pending | Medium | In review | founder/orchestrator | Approve the technical set; verify retention legally | [[ADR-004-sys-security-parameters]] |
| KI-003 | API contract gap | EMP field set resolved; remaining TODOs: permission naming, status enums, pagination details | Medium | Partially resolved | SA/BA | Resolve before module implementation | [[API-CONTRACT]] |
| KI-004 | Requirements gap | Attendance/leave open questions (OQ-ATT/LEV) remain | Medium | Open | BA/founder | Resolve before implementing dependent behavior | [[SRS-ATTENDANCE]] |
| KI-005 | Review reconciliation | Final review: H-1 fixed; H-2 blocked on OQ-EMP-05; residual Medium/Low documentation items | Medium | In review | orchestrator | Close remaining items after founder decision | [[AGENT-HANDOFF]] |
| KI-009 | Authorization decision | Employee-account creation authority: HR Admin demo flow vs `user:manage` Company Admin (OQ-EMP-05) | High | Needs founder decision | founder/BA/SA | Decide before account creation is implemented | [[SRS-EMPLOYEE]] |
| KI-010 | Business rule | EMP status-transition matrix, rehire, and Manager list-vs-detail scope remain open (OQ-EMP-04/12) | Medium | Open | BA/founder | Decide before manager/status UI | [[SRS-EMPLOYEE]] |
| KI-008 | Privacy consistency | `sessions.ip_address` stores a raw IP while audit stores `ip_hash` | Low | Open | SA | Decide hashing/retention for session IPs | [[DATABASE-DESIGN]] |
| KI-006 | Security contract conflict | Temporary-password delivery reconciled and independently verified (admin-supplied, 204, never returned/logged) | High | Resolved | SA/BE | None | [[AUTHENTICATION-ARCHITECTURE]] |
| KI-007 | Business rule conflict | Pending release on rejection/cancellation reconciled and independently verified in SRS, backend, and database docs | High | Resolved | BA/BE/SA | None | [[SRS-LEAVE]] |

## Rules
- Include only verified issues, risks, or explicit documentation gaps.
- Do not mark defects fixed without test/evidence.
- Link to detailed issue/task and relevant code/test evidence.
- Resolve this index only after the canonical issue/task record is updated.
