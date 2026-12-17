---
id: QA-STRATEGY-001
type: test-strategy
status: proposed
owner: QA
created: 2026-12-15
updated: 2026-12-17
tags: [hris, qa, testing]
---

# Test Strategy

> **Status: proposed (owner QA).** Updated by SA to align with approved decisions D-006 … D-016 and the proposed SRS. QA owns execution and evidence.

## 1. Objective

Verify the MVP demo end-to-end and protect tenant isolation, authorization, data integrity, timezone correctness, and the attendance/leave workflows. Tests must produce evidence that can be reviewed, not just assertions that something works.

## 2. Test layers

| Layer | Scope | Examples |
|---|---|---|
| Unit | Domain services, policy calculations, validation | Geofence distance and accuracy quality gate; late-minute calculation; working-day count; available-balance formula. |
| Integration | API + PostgreSQL + transactions | Idempotent clock-in; leave approval row locking; composite tenant FKs; append-only enforcement. |
| Contract | OpenAPI vs implementation; client compatibility | Generated spec diff gate; Flutter/web client type generation; response schema validation. |
| End-to-end | Seven-step MVP journey on web + mobile | See §3. |
| Security | Authentication, authorization, tenant isolation | See §4. |
| Mobile device | Flutter on emulator and physical device | GPS permission grant/deny, accuracy, HTTPS-only location, offline behavior. |

## 3. MVP critical journeys

1. HR Admin creates an employee and account.
2. Employee logs in on mobile and clocks in/out using GPS.
3. HR Admin sees attendance.
4. Employee submits a leave request.
5. Manager approves the request.
6. Employee sees the decision and updated leave balance.
7. HR Admin sees the dashboard summary.

Source: [[HRIS-MVP-demo]]. Each journey must also have at least one failure-path test.

## 4. Mandatory negative coverage

### 4.1 Cross-tenant isolation (D-009)

- HR Admin of tenant A cannot read or mutate tenant B employees, attendance, leave, balances, or dashboard.
- Cross-tenant identifiers return `404` (no existence disclosure).
- A client-supplied `tenant_id` in body/query/header is rejected (`TENANT_CONTEXT_FORBIDDEN`), and the principal's tenant is still authoritative.
- Composite-FK test: an attempt to create a child row referencing a parent in another tenant fails at the database level.

### 4.2 Role negatives ([[PERMISSION-MATRIX]] §8)

| ID | Case | Expected |
|---|---|---|
| NT-01 | Employee reads another employee's attendance | Denied |
| NT-02 | Manager decides a request outside direct reports | Denied |
| NT-03 | Manager decides own request | Denied |
| NT-04 | HR Admin of tenant A accesses tenant B | Not found |
| NT-05 | Employee cancels an APPROVED request | Denied |
| NT-06 | Modify/delete an attendance event | Denied (append-only) |
| NT-07 | Manager changes schedule/leave type/config | Denied |
| NT-08 | Unauthenticated request | 401 |
| NT-09 | Client sends `tenant_id` | Rejected/ignored; principal remains authoritative |
| NT-10 | Employee decides own request | Denied |
| NT-11 | Manager changes a leave balance directly | Denied |
| NT-12 | HR Admin decides own request | Denied (self-approval) |

Every positive permission needs at least one positive and one negative test.

### 4.3 GPS and attendance policy (D-006)

- Inside radius → accepted; outside radius → `ATT_OUT_OF_RADIUS`, no event.
- Accuracy above the 50 m quality gate → `ATT_LOW_ACCURACY`, and the radius is **not** expanded.
- Location permission denied → `ATT_PERMISSION_DENIED`, no event.
- Device offline → no server event; UI indicates online-only.
- Duplicate submission with the same idempotency key → exactly one event and an `Idempotent-Replayed` response.
- Multiple events in a day → daily summary uses first clock-in and last clock-out.
- Late flag: after start + 15-minute grace → late; within grace → not late.
- Timezone: an event at 08:00 WITA is stored as the UTC equivalent and rendered back as 08:00 WITA.
- Configuration values are read from configuration; changing them changes behavior without a code change.

### 4.4 Leave rules and balance concurrency (D-007, D-016)

- Working-day count excludes weekends and holidays.
- Insufficient balance rejected, including when PENDING requests consume available balance.
- Overlapping request rejected (service check and GiST exclusion constraint).
- Half-day request rejected.
- Self-approval and non-approver decisions rejected; HR fallback applies when no manager.
- Manager scope limited to direct reports; HR/Admin tenant scope.
- **Concurrency:** two approvals racing for the last available days → exactly one succeeds; balance never becomes negative (unless OQ-LEV-05 is decided otherwise).
- **Atomicity:** a failure mid-approval leaves status and balance unchanged (AC-LEV-015).
- **Idempotency:** repeating the same decision does not double-deduct (AC-LEV-016).
- APPROVED cancellation writes an audit record; balance restoration is pending OQ-LEV-02 and must be marked blocked/TODO, not guessed.

### 4.5 Contract drift

- CI regenerates `openapi.yaml` from the backend and fails if it differs from the committed file ([[ADR-003-api-contract-conventions]]).
- Response bodies validate against the OpenAPI schemas.
- Error responses validate as Problem Details with a stable `code`.
- Flutter client generation succeeds from the committed spec.

### 4.6 Mobile device testing note

- GPS behavior must be verified on a **physical device over HTTPS**; emulator/simulated coordinates are insufficient evidence (D-011).
- Cover permission granted, denied, "while using", and accuracy degradation.
- Record device model, OS version, app build, and observed coordinates/accuracy in the evidence.
- Do not capture real employee location; use synthetic test accounts.

## 5. Test data

- Synthetic data only: one fictional company (~50 employees), departments, positions, work locations, leave types, and holidays (D-012).
- At least two tenants for isolation tests.
- Demo reset must be repeatable and must not touch production data.
- Never use real employee data, real coordinates of real people, or production credentials.

## 6. Environments

- Local Docker Compose (PostgreSQL + API + web) per D-011.
- Mobile on emulator and at least one physical device with HTTPS.
- Hosted demo only after the vertical slice is ready.

## 7. Entry/exit criteria

- **Entry:** approved requirement + stable API contract for the tested slice.
- **Exit:** critical journeys pass, mandatory negatives pass, no unresolved critical/high defect, evidence recorded, known limitations documented.

## 8. Execution reporting

Record command, environment, date, result, and relevant output for every run. Distinguish `passed`, `failed`, `blocked`, and `not-run`. Do not claim a test passed without evidence.

## 9. Traceability

Map test cases to SRS acceptance criteria (`AC-ATT-*`, `AC-LEV-*`), permission negatives (`NT-*`), and decisions (`D-006`, `D-007`, `D-009`, `D-015`, `D-016`). Use `TC-<DOMAIN>-NNN` identifiers per [[DOCUMENTATION-STANDARDS]].

## 10. Related documents

- [[HRIS-MVP-demo]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[PERMISSION-MATRIX]]
- [[SECURITY-DESIGN]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[ADR-003-api-contract-conventions]]
- [[DECISION-REGISTER]]
