---
id: BRD-ATT-001
type: brd
status: proposed
owner: BA
created: 2026-12-15
updated: 2026-12-15
tags: [hris, attendance, business-requirement]
---

# BRD — Attendance Management

> Initial draft derived only from the current MVP/product documents. Detailed policies remain open until confirmed.

## 1. Purpose
Enable employees to record attendance through GPS-based clock-in/out and allow HR Admin to monitor attendance.

## 2. Business outcome
The client can see an employee's attendance event appear in the HR view after the employee clocks in/out on mobile.

## 3. Actors
- Employee
- HR Admin
- Company Admin (configuration, subject to detailed authorization design)

## 4. MVP scope
- GPS clock-in/out with work-location radius.
- Attendance history and summary.
- Lateness indication.
- HR Admin can view recorded attendance.

Out of MVP: correction workflow, approval workflow, fingerprint/QR integrations, advanced reports/export. See [[HRIS-MVP-demo]].

## 5. Business requirements
| ID | Requirement | Priority | Status |
|---|---|---|---|
| BR-ATT-001 | Employee can record clock-in/out from mobile using GPS | Must | Proposed |
| BR-ATT-002 | Attendance is associated with the correct employee and tenant | Must | Proposed |
| BR-ATT-003 | HR Admin can view attendance records | Must | Proposed |
| BR-ATT-004 | System can indicate lateness based on configured work schedule | Must | Proposed; schedule policy needs definition |

## 6. Business rules requiring confirmation
- Work schedule and timezone source.
- Radius boundary behavior and GPS accuracy tolerance.
- Whether clock-in and clock-out can be repeated or corrected.
- What happens when location permission is denied or GPS accuracy is poor.
- Offline behavior and duplicate submission handling.
- Definition of lateness and grace period.

## 7. Dependencies
- Employee and organization data: [[HRIS-MVP-demo]]
- Work locations and manager/HR roles: [[HRIS-basic-knowledge]]
- Data model: [[DATABASE-DESIGN]]
- API contract: [[API-CONTRACT]]
- Functional detail: [[SRS-ATTENDANCE]] (TODO)

## 8. Acceptance overview
- Employee can submit a valid GPS attendance event.
- Server validates user, tenant, and location policy.
- HR Admin can see the event for the correct employee.
- Invalid/out-of-radius submissions produce a clear rejection.
- Sensitive location data is not exposed to unauthorized users.

## 9. Open questions
See section 6. Do not implement policy-dependent behavior until resolved.

## Related documents
- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[SRS-ATTENDANCE]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[TEST-STRATEGY]]
