---
id: BRD-LEV-001
type: brd
status: proposed
owner: BA
created: 2026-12-15
updated: 2026-12-15
tags: [hris, leave, business-requirement]
---

# BRD — Leave Management

> Initial draft derived from the MVP/product documents. Entitlement and calendar policies are not fully specified.

## 1. Purpose
Allow employees to submit leave requests, managers to approve them, and employees to see request status and updated leave balance.

## 2. Business outcome
A complete one-level leave request and approval flow can be demonstrated.

## 3. Actors
- Employee
- Manager
- HR Admin

## 4. MVP scope
- Configurable leave types.
- Leave balance.
- Leave request and one-level approval.
- Request history and holidays.
- Employee can view request status and balance.

Out of MVP: multi-level approval and attachments. See [[HRIS-MVP-demo]].

## 5. Business requirements
| ID | Requirement | Priority | Status |
|---|---|---|---|
| BR-LEV-001 | Employee can submit a leave request | Must | Proposed |
| BR-LEV-002 | Manager can approve or reject a request | Must | Proposed |
| BR-LEV-003 | Approved request updates employee leave balance | Must | Proposed |
| BR-LEV-004 | Employee can view request status and remaining balance | Must | Proposed |
| BR-LEV-005 | HR Admin can view leave requests and summary | Must | Proposed |

## 6. Business rules requiring confirmation
- Entitlement grant and accrual policy.
- Leave-year start/end and carry-over policy.
- Working days, weekends, public holidays, and collective leave treatment.
- Whether balance is reserved at submission or deducted at approval.
- Cancellation and amendment behavior.
- Overlapping requests and insufficient balance behavior.
- Manager fallback when no direct manager is assigned.

The source product document states that leave balance decreases when a request is approved; retain that as the current proposed rule pending approval. See [[HRIS-basic-knowledge]].

## 7. Dependencies
- Employee/manager relationship: [[HRIS-MVP-demo]]
- Functional detail: [[SRS-LEAVE]] (TODO)
- Data model: [[DATABASE-DESIGN]]
- API contract: [[API-CONTRACT]]
- Test plan: [[TEST-STRATEGY]]

## 8. Acceptance overview
- Employee can submit a valid request.
- Only the authorized manager can decide it.
- Approved request updates balance according to the approved rule.
- Employee can see current status and balance.
- Unauthorized users cannot view or act on another tenant's requests.

## 9. Open questions
Resolve policy items in section 6 before production behavior is finalized.

## Related documents
- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[SRS-LEAVE]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[TEST-STRATEGY]]
