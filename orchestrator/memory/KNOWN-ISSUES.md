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
| KI-002 | Security design gap | Auth parameters open: token TTLs, CSRF/cookie policy, rate-limit thresholds, inactive-account response | High | Open | SA/founder | Decide before auth implementation | [[AUTHENTICATION-ARCHITECTURE]] |
| KI-003 | API contract gap | Contract TODOs: employee field set, permission naming, status enums, pagination details | Medium | Open | SA/BA | Resolve after independent review | [[API-CONTRACT]] |
| KI-004 | Requirements gap | Attendance/leave open questions (OQ-ATT/LEV) remain | Medium | Open | BA/founder | Resolve before implementing dependent behavior | [[SRS-ATTENDANCE]] |
| KI-005 | Review reconciliation | Decision-closure reconciliation complete; final independent re-review pending | High | In review | orchestrator | Run final reviewer and reconcile findings | [[AGENT-HANDOFF]] |
| KI-006 | Security contract conflict | Temporary-password delivery reconciled: admin-supplied, 204, never returned/logged (pending final review) | High | Partially resolved | SA/BE | Independent verification | [[AUTHENTICATION-ARCHITECTURE]] |
| KI-007 | Business rule conflict | Pending release on rejection/cancellation reconciled in SRS, backend, and database docs (pending final review) | High | Partially resolved | BA/BE/SA | Independent verification | [[SRS-LEAVE]] |

## Rules
- Include only verified issues, risks, or explicit documentation gaps.
- Do not mark defects fixed without test/evidence.
- Link to detailed issue/task and relevant code/test evidence.
- Resolve this index only after the canonical issue/task record is updated.
