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

> **Status: proposed (owner QA).** This revision adds the MVP scenario catalogue and the requirement-to-acceptance-criteria traceability verification after decision reconciliation (D-004 … D-024). **No test in this document has been executed**: no application source code exists yet. Every scenario is `not-run`.

## 1. Objective

Verify the MVP demo end-to-end and protect tenant isolation, authorization, data integrity, timezone correctness, and the attendance/leave workflows. Tests must produce reviewable evidence, not just assertions that something works.

## 2. Scope and status

- **In scope:** the seven-step demo journey ([[HRIS-MVP-demo]] §2), the attendance and leave rules in [[BRD-ATTENDANCE]], [[BRD-LEAVE]], [[SRS-ATTENDANCE]], [[SRS-LEAVE]], the permission model in [[PERMISSION-MATRIX]], and the security decisions D-005, D-006, D-007, D-008, D-009, D-014, D-015, D-017 … D-024 ([[DECISION-REGISTER]]).
- **Out of scope:** HR Administration, Payroll, multi-level approval, attachments, half-day leave (D-016), attendance correction/approval, fingerprint/QR, and Super Admin (D-005). See [[HRIS-MVP-demo]] §3.
- **Evidence status:** catalogue only. No environment, build, or test run exists. Do not read this document as proof that any behavior works.

## 3. Test layers and evidence type

| Layer | Scope | Evidence |
|---|---|---|
| Unit | Domain services, policy calculations, validation | Test output; coverage of boundary values |
| Integration (real PostgreSQL) | API + database + transactions + constraints | Command, database state before/after, logs |
| Contract | OpenAPI vs implementation; client compatibility | Drift diff; schema validation output |
| Web E2E | Next.js flows for the seven-step journey | Recorded steps, screenshots (synthetic data), response traces |
| Mobile widget/device | Flutter widgets and GPS on device | Widget test output; device model/OS/build, observed accuracy |
| Security negative | AuthN/AuthZ, tenant isolation, secret handling | Request/response pairs, log inspection, database inspection |

## 4. Test identifiers and conventions

- Test case: `TC-<DOMAIN>-NNN` ([[DOCUMENTATION-STANDARDS]] §4). Domains: `AUTH`, `TEN`, `ATT`, `LEV`, `ROLE`, `WEB`, `MOB`.
- Traceability targets: `FR-*`, `AC-*`, `BRULE-*`, `NT-*`, `D-*`.
- Every scenario table row is a **design**, not an execution record. Execution uses [[TEMPLATE-TEST-CASE]] and [[TEMPLATE-TEST-REPORT]] and must record environment, command, date, expected/actual, and evidence.
- Synthetic data only (D-012): one fictional company (~50 employees), at least two tenants for isolation tests, no real employee data or real coordinates.

## 5. MVP scenario catalogue

### 5.1 Seven-step demo journey

| Step | Role | Device | Scenario |
|---|---|---|---|
| 1 | HR Admin | Web | TC-WEB-001, TC-WEB-002 |
| 2 | Employee | Mobile | TC-MOB-001, TC-MOB-002, TC-MOB-003 |
| 3 | HR Admin | Web | TC-WEB-003 |
| 4 | Employee | Mobile | TC-MOB-004, TC-LEV-001 |
| 5 | Manager | Web | TC-WEB-004, TC-LEV-004 |
| 6 | Employee | Mobile | TC-MOB-005, TC-LEV-030 |
| 7 | HR Admin | Web | TC-WEB-005 |

Each step has at least one failure-path scenario (§5.6, §5.7).

### 5.2 Authentication and account security (`TC-AUTH`)

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-AUTH-001 | Login with email + password; email maps to exactly one tenant; no company code | Integration | Success; access + refresh token; tenant from principal | D-019 |
| TC-AUTH-002 | Login with company code when the email matches multiple tenants | Integration | Success for the selected tenant | D-019 |
| TC-AUTH-003 | Ambiguous email without company code | Integration | `401 AUTH_INVALID_CREDENTIALS`; no tenant names disclosed | D-019 |
| TC-AUTH-004 | Wrong password, unknown email, and unknown company code | Security negative | Identical generic error and timing shape; no tenant/user existence disclosure | D-019 |
| TC-AUTH-005 | Burst of failed logins | Security negative | `429 AUTH_RATE_LIMITED`; threshold is configuration | D-022 |
| TC-AUTH-006 | Disabled user or tenant | Integration | `403 AUTH_ACCOUNT_DISABLED` | D-005 |
| TC-AUTH-007 | New password shorter than 12 characters | Integration | `400 AUTH_PASSWORD_POLICY` | D-022 |
| TC-AUTH-008 | 12+ character passphrase with spaces, no upper/digit/symbol requirement | Integration | Accepted | D-022 |
| TC-AUTH-009 | No forced periodic password expiry | Contract/config inspection | No expiry-driven password-change requirement in the MVP | D-022 |
| TC-AUTH-010 | Authorized admin resets another user's password with a temporary password | Integration | `204 No Content`, empty body | D-014, D-017 |
| TC-AUTH-011 | Inspect reset response, application logs, and audit entries | Security negative | Temporary password never returned and never logged | D-017 |
| TC-AUTH-012 | After reset, use a previously issued refresh token | Integration | Rejected; all sessions revoked (`AUTH_SESSION_REVOKED`) | D-008, D-017 |
| TC-AUTH-013 | Log in after reset | Integration | `403 AUTH_PASSWORD_CHANGE_REQUIRED` (or `must_change_password`) until changed | D-014 |
| TC-AUTH-014 | Inspect stored credential after reset/change | Integration (DB) | Argon2id hash only; no plaintext | D-008, D-022 |
| TC-AUTH-015 | HR Admin or Manager calls the reset endpoint (no `user:manage`) | Security negative | `403 AUTH_FORBIDDEN`; no plaintext in response (NT-13) | D-005, PERMISSION-MATRIX |
| TC-AUTH-016 | Refresh rotation; replay an old refresh token | Integration | Rotation succeeds once; replay returns `AUTH_TOKEN_REUSED` and revokes the family | D-008 |
| TC-AUTH-017 | Logout, then reuse the session's refresh token | Integration | `AUTH_SESSION_REVOKED` | D-008 |
| TC-AUTH-018 | Request a protected endpoint without a token | Security negative | `401 AUTH_UNAUTHENTICATED` (NT-08) | D-005 |
| TC-AUTH-019 | Change own password with correct current password | Integration | Policy validated; old sessions handled per D-008; new password works | D-022 |

### 5.3 Tenant isolation (`TC-TEN`)

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-TEN-001 | Client sends `tenant_id` in a request body | Security negative | `400 TENANT_CONTEXT_FORBIDDEN`; principal tenant still authoritative | D-009, NT-09 |
| TC-TEN-002 | Client sends `tenant_id` in query and in a header | Security negative | `400 TENANT_CONTEXT_FORBIDDEN` for both | D-009, NT-09 |
| TC-TEN-003 | Tenant A user requests a tenant B resource UUID directly | Integration | `404 NOT_FOUND` (no existence disclosure) | D-009 |
| TC-TEN-004 | Tenant A lists attendance, leave, balances, employees, dashboard | Integration | No tenant B row is ever returned | D-009 |
| TC-TEN-005 | Tenant B user opens a tenant A leave request | Integration | `404 LEV_NOT_FOUND` (AC-LEV-014, EX-LEV-10) | D-009, FR-LEV-009 |
| TC-TEN-006 | HR Admin of tenant A opens attendance of tenant B | Integration | Not visible (AC-ATT-010, NT-04) | D-009 |
| TC-TEN-007 | Insert a child row whose parent belongs to another tenant | Integration (DB) | Rejected by composite foreign key | D-009 |
| TC-TEN-008 | Attempt to bypass the Prisma tenant extension with raw SQL | Integration | Query still constrained or rejected; no cross-tenant rows | D-009 |
| TC-TEN-009 | Dashboard summary for tenant A | Integration | Counts only tenant A data | D-009 |

### 5.4 Attendance (`TC-ATT`)

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-ATT-001 | Clock-in inside radius with acceptable accuracy | Integration + mobile | Event stored with UTC timestamp; visible to HR Admin (AC-ATT-001) | FR-ATT-001/003, BRULE-ATT-003 |
| TC-ATT-002 | Clock-in outside radius | Integration | `422 ATT_OUT_OF_RADIUS`; no event (AC-ATT-002) | FR-ATT-003 |
| TC-ATT-003 | (a) Inside radius but accuracy > 50 m; (b) outside radius with excellent accuracy | Unit + integration | (a) `422 ATT_LOW_ACCURACY`; (b) `ATT_OUT_OF_RADIUS`. The accuracy gate never expands the radius (AC-ATT-003) | FR-ATT-004, BRULE-ATT-004 |
| TC-ATT-004 | Device location permission denied | Mobile device + integration | `422 ATT_PERMISSION_DENIED`; no event (AC-ATT-004) | FR-ATT-010, BRULE-ATT-008 |
| TC-ATT-005 | Submit the same `Idempotency-Key` twice | Integration | Exactly one event; replay returns the original result with `Idempotent-Replayed: true` (AC-ATT-005) | FR-ATT-005, BRULE-ATT-006 |
| TC-ATT-006 | Two clock-ins and two clock-outs in one day | Integration | Daily summary uses first clock-in and last clock-out; all events retained (AC-ATT-006) | FR-ATT-007, BRULE-ATT-010 |
| TC-ATT-007 | Clock-in at start + 15 min (boundary), just after, and within grace | Unit + integration | Within/boundary grace → not late; after grace → late with correct late minutes (AC-ATT-007) | FR-ATT-006, BRULE-ATT-005 |
| TC-ATT-008 | Device offline, employee taps clock-in | Mobile widget/device | UI shows online-only state; nothing queued or sent; no server event (AC-ATT-008) | BRULE-ATT-007 |
| TC-ATT-009 | Attempt to update or delete a stored attendance event | Integration | `ATT_IMMUTABLE` (AC-ATT-009, NT-06) | FR-ATT-013, BRULE-ATT-009 |
| TC-ATT-010 | Event at 08:00 WITA | Integration + mobile | Stored as the UTC equivalent; rendered back as 08:00 WITA (AC-ATT-011) | FR-ATT-011, BRULE-ATT-001 |
| TC-ATT-011 | Work location has a schedule override | Integration | Late calculation uses the override, not the tenant default; displayed in the location's IANA zone (AC-ATT-014) | FR-ATT-012, BRULE-ATT-002 |
| TC-ATT-012 | Retention configured to 90 days; an event is older than retention | Integration + job | Precise coordinates/accuracy purged; attendance business facts remain; changing the value changes behavior without code change (AC-ATT-015) | FR-ATT-014, BRULE-ATT-012, D-023 |
| TC-ATT-013 | Clock-out with no clock-in that day | Integration | **Blocked:** whether it is accepted or rejected is OQ-ATT-04 | Open |
| TC-ATT-014 | Employee clocks in on behalf of another employee | Security negative | `422 ATT_EMPLOYEE_INVALID` (EX-ATT-08) | FR-ATT-001 |
| TC-ATT-015 | Inactive employee, or missing location/schedule/threshold | Integration | `ATT_EMPLOYEE_INVALID` or `ATT_CONFIG_MISSING`; no event (EX-ATT-07) | FR-ATT-001 |
| TC-ATT-016 | Change radius/accuracy/grace/schedule via configuration | Integration + unit | Behavior changes with no code change (BRULE-ATT-011) | FR-ATT-003/004/006/012 |
| TC-ATT-017 | Inspect application logs after clock-in/out | Security negative | No precise coordinates or accuracy values logged | D-023, SECURITY-DESIGN |
| TC-ATT-018 | Exact radius boundary (100 m) | Unit | **Blocked:** inclusive vs exclusive is OQ-ATT-03 | Open |
| TC-ATT-019 | Valid clock-out | Integration | OUT event stored append-only | FR-ATT-002 |
| TC-ATT-020 | Employee reads personal history; tries another employee's | Integration | Own history only; other's denied/not found (AC-ATT-013, NT-01) | FR-ATT-008 |
| TC-ATT-021 | HR Admin reads tenant events and daily summary | Integration + web | Only own tenant's data (AC-ATT-012) | FR-ATT-009 |
| TC-ATT-022 | Location without IANA zone, or employee moves location mid-day | Integration | **Blocked:** behavior is OQ-ATT-05 | Open |
| TC-ATT-023 | Compare server clock vs manipulated device clock | Integration | **Blocked:** reference clock is OQ-ATT-07 (server proposed) | Open |

### 5.5 Leave (`TC-LEV`)

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-LEV-001 | Entitlement 12, no pending; submit 3 working days | Integration | PENDING created; available = 9 (AC-LEV-001) | FR-LEV-001/003, BRULE-LEV-007 |
| TC-LEV-002 | Available 9; submit 10 working days | Integration | `422 LEV_INSUFFICIENT_BALANCE` (AC-LEV-002) | FR-LEV-003, BRULE-LEV-009 |
| TC-LEV-003 | Submit a range overlapping an existing request | Integration | `422 LEV_OVERLAP` (AC-LEV-003) | FR-LEV-004, BRULE-LEV-008 |
| TC-LEV-004 | Manager approves a direct report's PENDING request | Integration | APPROVED; `pending_days` → `used_days`; audit (AC-LEV-004) | FR-LEV-005/007, BRULE-LEV-006 |
| TC-LEV-005 | Manager rejects a PENDING request | Integration | REJECTED; pending released exactly once; used unchanged (AC-LEV-005) | FR-LEV-006/016, BRULE-LEV-015 |
| TC-LEV-006 | Range includes weekend and a public holiday | Unit + integration | Only working days counted (AC-LEV-006) | FR-LEV-002, BRULE-LEV-005 |
| TC-LEV-007 | Manager approves own request | Security negative | `403 LEV_SELF_APPROVAL` (AC-LEV-007, NT-03) | FR-LEV-013 |
| TC-LEV-008 | Non-manager/peer/manager of another team approves | Security negative | `403 LEV_NOT_APPROVER` (AC-LEV-008, NT-02) | FR-LEV-005 |
| TC-LEV-009 | APPROVED request partly consumed; HR Admin cancels | Integration | CANCELLED; only unused days returned once; audit records actor/time/reason/adjustment (AC-LEV-009) | FR-LEV-011, BRULE-LEV-016, D-024 |
| TC-LEV-010 | Employee cancels own PENDING request | Integration | CANCELLED; pending released once; used unchanged (AC-LEV-010) | FR-LEV-010/016, BRULE-LEV-011 |
| TC-LEV-011 | Employee without a manager submits; HR Admin decides | Integration | HR Admin is the fallback approver (AC-LEV-011) | FR-LEV-012, BRULE-LEV-013 |
| TC-LEV-012 | Half-day request | Integration | `422 LEV_HALF_DAY_UNSUPPORTED` (AC-LEV-012) | FR-LEV-014, BRULE-LEV-010 |
| TC-LEV-013 | Two approvals race for the last available days | Integration (row locks) | Exactly one succeeds; balance never negative (AC-LEV-013); OQ-LEV-05 noted | FR-LEV-007 |
| TC-LEV-014 | Tenant B user accesses a tenant A request | Integration | Not found (AC-LEV-014) | FR-LEV-009 |
| TC-LEV-015 | Fault injected after balance change, before commit | Integration | Rollback; status PENDING; balances unchanged; no partial audit (AC-LEV-015) | FR-LEV-007 |
| TC-LEV-016 | Same approval sent twice | Integration | One pending→used movement (AC-LEV-016) | FR-LEV-007 |
| TC-LEV-017 | Calendar year changes with last year's remaining balance | Integration | New annual grant; no carry-over (AC-LEV-017) | FR-LEV-015, BRULE-LEV-001..004 |
| TC-LEV-018 | Same rejection sent twice | Integration | Pending released once; used unchanged (AC-LEV-018) | FR-LEV-006/016 |
| TC-LEV-019 | Same approved cancellation sent twice | Integration | Unused portion returned once; ledger not duplicated (AC-LEV-019) | FR-LEV-011 |
| TC-LEV-020 | End date before start date | Integration | `422 LEV_INVALID_RANGE` (V-LEV-02) | FR-LEV-001 |
| TC-LEV-021 | Range contains no working day | Integration | `422 LEV_NO_WORKING_DAY` (EX-LEV-04) | FR-LEV-002 |
| TC-LEV-022 | Approve/reject a non-PENDING request | Integration | `409 LEV_INVALID_STATE` (EX-LEV-08) | FR-LEV-005/006 |
| TC-LEV-023 | Balance changes between submit and approve so approval would overdraw | Integration | Atomic rejection; request stays PENDING (EX-LEV-09); OQ-LEV-07 noted | FR-LEV-007 |
| TC-LEV-024 | Employee cancels an APPROVED request | Security negative | Denied (NT-05) | FR-LEV-010/011 |
| TC-LEV-025 | Manager writes a leave balance directly | Security negative | Denied (NT-11) | PERMISSION-MATRIX |
| TC-LEV-026 | HR Admin decides own request | Security negative | `LEV_SELF_APPROVAL` (NT-12) | FR-LEV-013 |
| TC-LEV-027 | Employee A reads B's request reason/balance | Security negative | Denied/not found; reason treated as personal data | NFR privacy |
| TC-LEV-028 | Insert overlapping request at database level | Integration (DB, GiST) | Exclusion constraint rejects | FR-LEV-004 |
| TC-LEV-029 | Pending request from another type/year consumes available | Integration | Available validation includes all relevant PENDING reservations | BRULE-LEV-007 |
| TC-LEV-030 | Employee reads own request status and balance | Integration + mobile | Correct status and available balance; other employee's denied | FR-LEV-008 |
| TC-LEV-031 | HR Admin lists tenant requests and leave summary | Integration + web | Tenant-scoped only | FR-LEV-009 |
| TC-LEV-032 | Change annual entitlement configuration | Integration | Behavior follows configuration without code change | BRULE-LEV-014 |
| TC-LEV-033 | Effective date of approved cancellation | Integration | **Blocked:** OQ-LEV-02 (cancellation date proposed) | Open |

### 5.6 Authorization and role negatives (`TC-ROLE`)

| ID | Scenario | Expected outcome | Traces to |
|---|---|---|---|
| TC-ROLE-001 | Employee reads another employee's attendance | Denied (NT-01) | PERMISSION-MATRIX |
| TC-ROLE-002 | Manager decides a request outside direct reports | Denied (NT-02) | D-015 |
| TC-ROLE-003 | Manager changes schedule, leave type, or attendance config | Denied (NT-07) | D-015 |
| TC-ROLE-004 | Unauthenticated request | `401` (NT-08; also TC-AUTH-018) | D-005 |
| TC-ROLE-005 | HR Admin of tenant A accesses tenant B | `404` (NT-04; also TC-TEN-006) | D-009 |
| TC-ROLE-006 | Client supplies tenant context | Rejected (NT-09; also TC-TEN-001/002) | D-009 |
| TC-ROLE-007 | Each positive permission in the matrix | Allowed only within its scope (Self/Team/Tenant) | PERMISSION-MATRIX §4 |
| TC-ROLE-008 | Company Admin administrative access vs HR operational access | Correct separation: user/company settings vs HR operations | D-015 |

### 5.7 Web end-to-end (`TC-WEB`)

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-WEB-001 | Step 1: HR Admin creates an employee and account | Web E2E | Employee and login account exist for the tenant | MVP step 1 |
| TC-WEB-002 | Step 1 negative: Manager/Employee tries to create an employee; invalid form | Web E2E | Denied; validation errors shown; no row created | NT-07 |
| TC-WEB-003 | Step 3: HR Admin sees the new attendance | Web E2E | Event and daily summary visible in own tenant | AC-ATT-012 |
| TC-WEB-004 | Step 5: Manager approves a direct report's leave | Web E2E | Status APPROVED; balance updated | AC-LEV-004 |
| TC-WEB-005 | Step 7: HR Admin dashboard | Web E2E | Employee count, present today, late, pending leave summarize the tenant | MVP step 7 |
| TC-WEB-006 | Web session cookie and CSRF behavior | Web E2E/security | Refresh cookie is httpOnly/Secure; state-changing requests are CSRF-protected | D-008 |

### 5.8 Mobile widget and device (`TC-MOB`)

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-MOB-001 | Step 2: employee logs in and clocks in with GPS on a physical device over HTTPS | Mobile device | Event accepted with real GPS; evidence records device/OS/build/accuracy | AC-ATT-001, D-011 |
| TC-MOB-002 | Clock-out | Mobile widget/device | OUT event accepted; summary shows last out | FR-ATT-002 |
| TC-MOB-003 | Location permission denied; low accuracy; out of radius | Mobile widget/device | Distinct messages; no event; retry guidance | AC-ATT-003/004 |
| TC-MOB-004 | Step 4: submit leave | Mobile widget/device | PENDING created; available balance shown | AC-LEV-001 |
| TC-MOB-005 | Step 6: view decision and updated balance | Mobile widget/device | APPROVED status and reduced available balance | AC-LEV-004, FR-LEV-008 |
| TC-MOB-006 | Offline clock-in | Mobile widget/device | Online-only indicator; no queue; no event | AC-ATT-008 |
| TC-MOB-007 | Inspect secure storage | Mobile security | Refresh token in secure storage, not plaintext preferences | D-008 |
| TC-MOB-008 | Widget states | Mobile widget | Button state correct for no-permission, loading, success, error | AC-ATT-003/004 |

## 6. Mandatory negative coverage summary

| Negative family | Scenarios |
|---|---|
| Cross-tenant access | TC-TEN-001 … TC-TEN-009, TC-LEV-014, TC-ROLE-005 |
| Role escalation / missing permission | TC-ROLE-001 … TC-ROLE-008, TC-AUTH-015 |
| Self-approval | TC-LEV-007, TC-LEV-026 |
| Out of radius | TC-ATT-002 |
| Low accuracy (gate must not extend radius) | TC-ATT-003 |
| Permission denied | TC-ATT-004 |
| Duplicate / idempotent submission | TC-ATT-005, TC-LEV-016, TC-LEV-018, TC-LEV-019 |
| Pending release on rejection/cancel | TC-LEV-005, TC-LEV-010, TC-LEV-018 |
| Double approval | TC-LEV-013, TC-LEV-016 |
| Insufficient balance | TC-LEV-002, TC-LEV-023 |
| Approved cancellation unused portion | TC-LEV-009, TC-LEV-019 |
| Forced password change | TC-AUTH-013 |
| Temporary password never returned/logged | TC-AUTH-010, TC-AUTH-011, TC-AUTH-015 |
| Immutable attendance | TC-ATT-009 |
| Unauthenticated | TC-AUTH-018, TC-ROLE-004 |

## 7. Requirement-to-test traceability

### 7.1 Attendance SRS

| FR | AC | Test scenarios |
|---|---|---|
| FR-ATT-001 | AC-ATT-001, 005, 008 | TC-ATT-001, TC-ATT-005, TC-ATT-008, TC-ATT-014, TC-ATT-015 |
| FR-ATT-002 | AC-ATT-001 | TC-ATT-019, TC-ATT-006 |
| FR-ATT-003 | AC-ATT-002 | TC-ATT-001, TC-ATT-002, TC-ATT-018 |
| FR-ATT-004 | AC-ATT-003 | TC-ATT-003 |
| FR-ATT-005 | AC-ATT-005 | TC-ATT-005 |
| FR-ATT-006 | AC-ATT-007 | TC-ATT-007 |
| FR-ATT-007 | AC-ATT-006 | TC-ATT-006 |
| FR-ATT-008 | AC-ATT-013 | TC-ATT-020 |
| FR-ATT-009 | AC-ATT-010, 012 | TC-ATT-021, TC-TEN-006 |
| FR-ATT-010 | AC-ATT-004 | TC-ATT-004 |
| FR-ATT-011 | AC-ATT-011 | TC-ATT-010 |
| FR-ATT-012 | AC-ATT-014 | TC-ATT-011 |
| FR-ATT-013 | AC-ATT-009 | TC-ATT-009 |
| FR-ATT-014 | AC-ATT-015 | TC-ATT-012 |

| AC | Test scenario |
|---|---|
| AC-ATT-001 | TC-ATT-001 |
| AC-ATT-002 | TC-ATT-002 |
| AC-ATT-003 | TC-ATT-003 |
| AC-ATT-004 | TC-ATT-004 |
| AC-ATT-005 | TC-ATT-005 |
| AC-ATT-006 | TC-ATT-006 |
| AC-ATT-007 | TC-ATT-007 |
| AC-ATT-008 | TC-ATT-008 |
| AC-ATT-009 | TC-ATT-009 |
| AC-ATT-010 | TC-TEN-006 |
| AC-ATT-011 | TC-ATT-010 |
| AC-ATT-012 | TC-ATT-021 |
| AC-ATT-013 | TC-ATT-020 |
| AC-ATT-014 | TC-ATT-011 |
| AC-ATT-015 | TC-ATT-012 |

### 7.2 Leave SRS

| FR | AC | Test scenarios |
|---|---|---|
| FR-LEV-001 | AC-LEV-001, 002, 003, 006 | TC-LEV-001, TC-LEV-020 |
| FR-LEV-002 | AC-LEV-006 | TC-LEV-006, TC-LEV-021 |
| FR-LEV-003 | AC-LEV-001, 002 | TC-LEV-001, TC-LEV-002 |
| FR-LEV-004 | AC-LEV-003 | TC-LEV-003, TC-LEV-028 |
| FR-LEV-005 | AC-LEV-004, 008, 011 | TC-LEV-004, TC-LEV-008, TC-LEV-011, TC-LEV-022 |
| FR-LEV-006 | AC-LEV-005, 018 | TC-LEV-005, TC-LEV-018, TC-LEV-022 |
| FR-LEV-007 | AC-LEV-004, 013, 015, 016 | TC-LEV-004, TC-LEV-013, TC-LEV-015, TC-LEV-016, TC-LEV-023 |
| FR-LEV-008 | AC-LEV-001 | TC-LEV-030 |
| FR-LEV-009 | AC-LEV-014 | TC-LEV-031, TC-LEV-014 |
| FR-LEV-010 | AC-LEV-010, 018 | TC-LEV-010, TC-LEV-024 |
| FR-LEV-011 | AC-LEV-009, 019 | TC-LEV-009, TC-LEV-019, TC-LEV-033 |
| FR-LEV-012 | AC-LEV-011 | TC-LEV-011 |
| FR-LEV-013 | AC-LEV-007 | TC-LEV-007, TC-LEV-026 |
| FR-LEV-014 | AC-LEV-012 | TC-LEV-012 |
| FR-LEV-015 | AC-LEV-017 | TC-LEV-017 |
| FR-LEV-016 | AC-LEV-005, 010, 018 | TC-LEV-005, TC-LEV-010, TC-LEV-018 |

| AC | Test scenario |
|---|---|
| AC-LEV-001 | TC-LEV-001 |
| AC-LEV-002 | TC-LEV-002 |
| AC-LEV-003 | TC-LEV-003 |
| AC-LEV-004 | TC-LEV-004 |
| AC-LEV-005 | TC-LEV-005 |
| AC-LEV-006 | TC-LEV-006 |
| AC-LEV-007 | TC-LEV-007 |
| AC-LEV-008 | TC-LEV-008 |
| AC-LEV-009 | TC-LEV-009 |
| AC-LEV-010 | TC-LEV-010 |
| AC-LEV-011 | TC-LEV-011 |
| AC-LEV-012 | TC-LEV-012 |
| AC-LEV-013 | TC-LEV-013 |
| AC-LEV-014 | TC-LEV-014 |
| AC-LEV-015 | TC-LEV-015 |
| AC-LEV-016 | TC-LEV-016 |
| AC-LEV-017 | TC-LEV-017 |
| AC-LEV-018 | TC-LEV-018 |
| AC-LEV-019 | TC-LEV-019 |

### 7.3 Business rule coverage

| BRULE | Test scenario(s) |
|---|---|
| BRULE-ATT-001 | TC-ATT-010 |
| BRULE-ATT-002 | TC-ATT-011 |
| BRULE-ATT-003 | TC-ATT-001, TC-ATT-002 |
| BRULE-ATT-004 | TC-ATT-003 |
| BRULE-ATT-005 | TC-ATT-007 |
| BRULE-ATT-006 | TC-ATT-005 |
| BRULE-ATT-007 | TC-ATT-008 |
| BRULE-ATT-008 | TC-ATT-004 |
| BRULE-ATT-009 | TC-ATT-009 |
| BRULE-ATT-010 | TC-ATT-006 |
| BRULE-ATT-011 | TC-ATT-016 |
| BRULE-ATT-012 | TC-ATT-012, TC-ATT-017 |
| BRULE-LEV-001 | TC-LEV-017 |
| BRULE-LEV-002 | TC-LEV-017 |
| BRULE-LEV-003 | TC-LEV-017 |
| BRULE-LEV-004 | TC-LEV-017 |
| BRULE-LEV-005 | TC-LEV-006 |
| BRULE-LEV-006 | TC-LEV-004 |
| BRULE-LEV-007 | TC-LEV-001, TC-LEV-029 |
| BRULE-LEV-008 | TC-LEV-003, TC-LEV-028 |
| BRULE-LEV-009 | TC-LEV-002 |
| BRULE-LEV-010 | TC-LEV-012 |
| BRULE-LEV-011 | TC-LEV-010 |
| BRULE-LEV-012 | TC-LEV-009 |
| BRULE-LEV-013 | TC-LEV-011 |
| BRULE-LEV-014 | TC-LEV-032 |
| BRULE-LEV-015 | TC-LEV-005, TC-LEV-010, TC-LEV-018 |
| BRULE-LEV-016 | TC-LEV-009, TC-LEV-019 |

### 7.4 Orphan report

| Source | Items | Orphans |
|---|---|---|
| SRS-ATTENDANCE | 14 FR, 15 AC | None |
| SRS-LEAVE | 16 FR, 19 AC | None |
| BRD-ATTENDANCE | 12 BRULE | None |
| BRD-LEAVE | 16 BRULE | None |

`BRULE-LEV-014` is a configuration-policy rule, not a functional behavior; it is verified by TC-LEV-032 (configuration test) rather than an acceptance criterion, as noted in [[SRS-LEAVE]] §14. No orphan FR, AC, or BRULE was found. This is a mapping result only; no scenario has been run.

## 8. Untestable or blocked criteria

| Item | Status | Reason |
|---|---|---|
| TC-ATT-013 (clock-out without clock-in) | Blocked | OQ-ATT-04 undecided |
| TC-ATT-018 (radius boundary) | Blocked | OQ-ATT-03 undecided |
| TC-ATT-022 (timezone edge) | Blocked | OQ-ATT-05 undecided |
| TC-ATT-023 (server vs device clock) | Blocked | OQ-ATT-07 open (server proposed) |
| TC-LEV-033 (approved-cancel effective date) | Blocked | OQ-LEV-02 partly open |
| TC-LEV-013 non-negative assertion | Testable as written | AC-LEV-013 requires non-negative; OQ-LEV-05 may refine the rule |
| TC-LEV-023 revalidation | Testable as written | SRS requires revalidation; OQ-LEV-07 seeks confirmation |
| TC-LEV-017 proration | Not covered | OQ-LEV-06 open; no AC exists yet |
| TC-LEV-006 holiday definition | Partial | OQ-LEV-08 open; test uses configured holidays |
| Legal compliance of 90-day retention | Untestable now | Requires legal/regulatory verification (D-023); AC-ATT-015 covers purge mechanics only |
| Performance/availability NFRs | Untestable now | No targets defined in either SRS |
| Mock-location detection | Out of MVP | OQ-ATT-006 open; not a requirement |
| Team attendance view for Manager | Out of MVP | D-015 / PERMISSION-MATRIX |
| Employee-management field validation | Partial | Employee SRS missing; API fields are TODO |

## 9. Test data and environments

- Synthetic data only: one fictional company (~50 employees), departments, positions, work locations, leave types, and holidays (D-012).
- At least two tenants for isolation tests; separate users per role and per tenant.
- Fixed clock or injectable server time for grace, timezone, and year-rollover tests.
- Local Docker Compose (PostgreSQL + API + web) per D-011; mobile on emulator and at least one physical device over HTTPS.
- Demo reset must be repeatable and must never touch production data.
- Never use real employee data, real coordinates of real people, or production credentials.

## 10. Entry and exit criteria

- **Entry:** approved requirement and stable API contract for the tested slice; test data seeded; environment healthy.
- **Exit:** seven demo steps pass, mandatory negatives pass, no unresolved critical/high defect, evidence recorded, known limitations documented.
- A blocked scenario is not a pass. It must be reported as `blocked` with the blocking decision.

## 11. Execution reporting

Every run records command, environment, date, expected/actual result, and output. Distinguish `passed`, `failed`, `blocked`, and `not-run`. Never claim a test passed without evidence.

**Current status: every scenario is `not-run`.** There is no application, build, or test harness in the repository, so no result can be reported.

## 12. Residual gaps and risks

1. All scenarios are designs; none have been executed.
2. Mobile GPS evidence requires a physical device over HTTPS (D-011) and hardware availability is unconfirmed.
3. Five scenarios are blocked on open questions (OQ-ATT-03/04/05/07, OQ-LEV-02); OQ-LEV-05/06/07/08 affect assertions and data setup.
4. 90-day retention is a demo configuration, not a compliance claim; legal verification is pending (D-023).
5. Performance and availability have no targets, so they cannot be tested yet.
6. Exact rate-limit thresholds, token TTLs, cookie/CSRF details, and lockout policy remain open (see [[API-CONTRACT]] §13, [[HRIS-MVP-demo]] Annex A.5).
7. Employee-management and organization field sets are provisional (no employee SRS), which limits TC-WEB-001/002 precision.
8. AC-ATT-008 is a client UX assertion; unit tests cannot prove it, so it needs widget and physical-device evidence.
9. Dashboard metric definitions are only at MVP-summary level; TC-WEB-005 may need refinement when counts are specified.

## 13. Related documents

- [[HRIS-MVP-demo]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[PERMISSION-MATRIX]]
- [[SECURITY-DESIGN]]
- [[AUTHENTICATION-ARCHITECTURE]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[ADR-003-api-contract-conventions]]
- [[DECISION-REGISTER]]
- [[DECISION-CLOSURE-PLAN]]
- [[DOCUMENTATION-STANDARDS]]
- [[TEMPLATE-TEST-CASE]]
- [[TEMPLATE-TEST-REPORT]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-15 | Initial test strategy. | QA |
| 2026-12-17 | Aligned with decisions D-006 … D-016; added tenant, role, GPS, leave-concurrency, contract, and mobile sections. | SA |
| 2026-12-17 | QA revision: added the MVP scenario catalogue (AUTH/TEN/ATT/LEV/ROLE/WEB/MOB), mapped every FR/AC/BRULE of both SRS documents, reported zero orphans, recorded blocked/untestable items, and stated that no test has been executed. | QA |
