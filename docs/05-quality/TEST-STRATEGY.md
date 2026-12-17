---
id: QA-STRATEGY-001
type: test-strategy
status: proposed
owner: QA
created: 2026-12-15
updated: 2026-12-15
tags: [hris, qa, testing]
---

# Test Strategy

## 1. Objective
Verify the MVP demo end-to-end and protect tenant isolation, authorization, data integrity, and core workflows.

## 2. Test layers
- Unit: domain services, policy calculations, validation.
- Integration: API + database + transaction behavior.
- Contract: OpenAPI and client compatibility.
- End-to-end: seven-step MVP journey.
- Security: role access and tenant isolation negative tests.
- Mobile device: GPS permission, accuracy, denied permission, and physical-device behavior.

## 3. MVP critical journeys
1. HR Admin creates employee and account.
2. Employee logs in and clocks in/out using GPS.
3. HR Admin sees attendance.
4. Employee submits leave request.
5. Manager approves.
6. Employee sees decision and updated balance.
7. HR Admin sees dashboard summary.

Source: [[HRIS-MVP-demo]].

## 4. Mandatory negative coverage
- User cannot read/write another tenant's records.
- Employee cannot perform HR Admin or Manager actions.
- Unauthorized manager cannot approve another employee's request.
- Invalid GPS/location policy submissions are rejected.
- Duplicate/invalid requests do not corrupt attendance or leave balances.
- API does not expose unnecessary employee personal data.

## 5. Test data
Use synthetic data only. Provide a repeatable demo reset strategy without destructive access to production data.

## 6. Execution reporting
Record command, environment, date, result, and relevant output. Distinguish not-run, blocked, failed, and passed.

## Related documents
- [[HRIS-MVP-demo]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
- [[SECURITY-DESIGN]]
