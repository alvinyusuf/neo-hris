---
id: QA-STRATEGY-001
type: test-strategy
status: proposed
owner: QA
created: 2026-12-15
updated: 2026-12-29
tags: [hris, qa, testing]
---

# Test Strategy

> **Status: proposed (owner QA).** This catalogue contains 303 designed scenarios. [[TASK-QA-001]] records post-merge execution and traceability. [[TASK-UAT-001]] records 13/13 historical acceptance steps for its correlated flow. Map observed results to PASS, FAIL, BLOCKED, NOT RUN or NOT APPLICABLE with justification. Assign PASS only with observed evidence for that scenario.

## 1. Objective

Verify the MVP demo end-to-end and protect tenant isolation, authorization, data integrity, timezone correctness, and the attendance/leave workflows. Tests must produce reviewable evidence, not just assertions that something works.

## 2. Scope and status

- **In scope:** the seven-step demo journey ([[HRIS-MVP-demo]] §2), the attendance and leave rules in [[BRD-ATTENDANCE]], [[BRD-LEAVE]], [[SRS-ATTENDANCE]], [[SRS-LEAVE]], the employee identity rules in [[SRS-EMPLOYEE]], the permission model in [[PERMISSION-MATRIX]], the SYS contract (authentication/session, tenant isolation, audit, configuration permissions), the Slice 1 delivery boundary in [[SLICE-001-SYS-EMP-WEB]], and the security decisions D-005, D-006, D-007, D-008, D-009, D-014, D-015, D-017 … D-028 ([[DECISION-REGISTER]]).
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

- Test case: `TC-<DOMAIN>-NNN` ([[DOCUMENTATION-STANDARDS]] §4). Domains: `AUTH`, `TEN`, `AUD`, `WL`, `SET`, `ATT`, `LEV`, `ROLE`, `WEB`, `MOB`, and the Slice 1 domains `SYS` (SYS contract, acceptance-level), `EMP` (employee identity API), and `WEB-EMP` (web employee pages). `TC-SYS-*` is a slice view: where it repeats a detailed case from §5.9–§5.12, the detailed case is cross-referenced and remains authoritative.
- Traceability targets: `FR-*`, `AC-*`, `BRULE-*`, `NT-*`, `NT-TEN-*`, `D-*`, and the SYS architecture sections (`AUTH`, `TENANT`, `SECURITY`, `DATABASE`, `BACKEND`, `PERMISSION-MATRIX`).
- The SYS scenarios in §5.9–§5.13 are designed against the SYS contract recorded in [[ADR-004-sys-security-parameters]] (`AUTH-P-01` … `AUTH-P-12`, `TEN-P-01` … `TEN-P-05`, `AUD-P-01` … `AUD-P-04`). ADR-004 values are the **approved MVP implementation baseline** (D-032) and remain fully configurable; `AUD-P-04` (365-day retention, D-026) is approved as a demo value, but production retention still requires legal verification. Tests assert the configured value, never a hardcoded literal.
- **Password policy vs request validation:** a password-policy violation returns `400 AUTH_PASSWORD_POLICY`. `422 VALIDATION_FAILED` is reserved for non-policy request validation only (missing/unknown field, wrong type, or confirmation mismatch).
- **Session identity:** refresh/session scenarios identify a session by `sid` = `sessions.family_id`, which is stable across rotation. Reuse of a rotated token outside the grace window revokes the family.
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
| TC-AUTH-001 | Login with email + password and canonical company code; email belongs to one tenant | Integration | Success; access + refresh token per transport; tenant from principal | D-019 amended by D-049 |
| TC-AUTH-002 | Login with company code when the email matches multiple tenants | Integration | Success for the selected tenant | D-019 |
| TC-AUTH-003 | Omit company code with an email present in multiple tenants | Integration | `400 COMPANY_CODE_REQUIRED`; no tenant names disclosed | D-049 |
| TC-AUTH-004 | Wrong password, unknown email, and unknown company code | Security negative | Identical generic error and timing shape; no tenant/user existence disclosure | D-019 |
| TC-AUTH-005 | Burst of failed logins | Security negative | `429 AUTH_RATE_LIMITED`; threshold is configuration | D-022 |
| TC-AUTH-006 | Disabled user or tenant | Integration | `403 AUTH_ACCOUNT_DISABLED` | D-005 |
| TC-AUTH-007 | New password shorter than 12 characters | Integration | `400 AUTH_PASSWORD_POLICY` (policy error, not `422`) | D-022 |
| TC-AUTH-008 | 12+ character passphrase with spaces, no upper/digit/symbol requirement | Integration | Accepted | D-022 |
| TC-AUTH-009 | No forced periodic password expiry | Contract/config inspection | No expiry-driven password-change requirement in the MVP | D-022 |
| TC-AUTH-010 | Authorized admin resets another user's password with a temporary password | Integration | `204 No Content`, empty body | D-014, D-017 |
| TC-AUTH-011 | Inspect reset response, application logs, and audit entries | Security negative | Temporary password never returned and never logged | D-017 |
| TC-AUTH-012 | After reset, use a previously issued refresh token | Integration | Rejected; all sessions revoked (`AUTH_SESSION_REVOKED`) | D-008, D-017 |
| TC-AUTH-013 | Log in after reset | Integration | `403 AUTH_PASSWORD_CHANGE_REQUIRED` (or `must_change_password`) until changed | D-014 |
| TC-AUTH-014 | Inspect stored credential after reset/change | Integration (DB) | Argon2id hash with `m=19456, t=2, p=1`; no plaintext | D-008, D-022; AUTH-P-05 |
| TC-AUTH-015 | HR Admin or Manager calls the reset endpoint (no `user:manage`) | Security negative | `403 AUTH_FORBIDDEN`; no plaintext in response (NT-13) | D-005, PERMISSION-MATRIX |
| TC-AUTH-016 | Refresh rotation; replay an old refresh token | Integration | Rotation succeeds once; `sid` (= `sessions.family_id`) is unchanged; replay returns `AUTH_TOKEN_REUSED` and revokes the family | D-008 |
| TC-AUTH-017 | Logout, then reuse the session's refresh token | Integration | `AUTH_SESSION_REVOKED` | D-008 |
| TC-AUTH-018 | Request a protected endpoint without a token | Security negative | `401 AUTH_UNAUTHENTICATED` (NT-08) | D-005 |
| TC-AUTH-019 | Change own password with correct current password | Integration | Policy validated; other session families revoked and the current family stays usable (D-034); new password works; no fresh login required for the current family | D-022; D-034 |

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

### 5.9 Authentication SYS contract (`TC-AUTH-020`+)

Baseline: access token 15 minutes; refresh 7 days sliding; absolute session 30 days; rotation with hashed refresh and reuse detection; 30-second concurrent-refresh grace; HS256 with `kid` rotation; cookie `HttpOnly`/`Secure`/`SameSite=Lax`/`Path=/auth`; CSRF origin + double-submit; rate limit 5/15 min per account and 20/15 min per IP with a 15-minute lockout; inactive account `403` only after valid credentials; admin reset `204` with no secret, all sessions revoked, forced change; Argon2id. The absolute cap is read from `absolute_expires_at`, set at login and immutable across rotation; the grace window is measured from `rotated_at`. A self-service password change revokes every other session family and keeps the current family usable (D-034).

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-AUTH-020 | Access-token validity window (15 min) | Integration | Accepted before 15 min; `401 AUTH_TOKEN_EXPIRED` after expiry plus the configured leeway; no silent extension | AUTH §4.1/§4.2/§7; D-008 |
| TC-AUTH-021 | Refresh sliding lifetime (7 days) | Integration | Each successful refresh moves refresh expiry to now + 7 days; a token idle for more than 7 days is rejected with `AUTH_UNAUTHENTICATED` | AUTH §4.4; D-008 |
| TC-AUTH-022 | Absolute session lifetime (30 days) | Integration | Continuous refreshes cannot extend a session past 30 days from login; at the cap the session is rejected (`AUTH_SESSION_REVOKED`) and re-login is required | AUTH §4.1/§4.5; D-008 |
| TC-AUTH-023 | Refresh token is stored hashed only | Integration (DB) | `sessions.refresh_token_hash` holds a SHA-256 hash; lookup is constant-time; the raw token appears neither in the database nor in logs | AUTH §5 (AUTH-P-06); DATABASE §4.3; D-008 |
| TC-AUTH-024 | Simultaneous refresh inside the 30-second grace | Integration (concurrency) | Both requests succeed with identical immediate successor credentials and unchanged `sid`. The family has exactly two rows and one active tip; the predecessor pointer identifies that successor. The retry preserves the committed timestamps, expiry and revocation state. | AUTH §4.4/§7 (AUTH-P-10); D-008; D-057 |
| TC-AUTH-025 | Simultaneous refresh outside the grace | Integration (concurrency) | The later presentation of the already-rotated token is treated as reuse: `401 AUTH_TOKEN_REUSED`; the family identified by `sid` and the session are revoked | AUTH §4.4; D-008 |
| TC-AUTH-026 | Refresh replay after a normal rotation | Integration | Replaying any rotated token after grace revokes the whole family (`sid`); the newest token stops working; `token.reuse_detected` is audited | AUTH §4.4; D-008 |
| TC-AUTH-027 | Access JWT uses HS256 with `kid` rotation | Integration + contract | Header pins `alg=HS256` and a `kid`; tokens signed with the active and the previous key are accepted, an older/unknown `kid` is rejected; `alg=none` or algorithm substitution is rejected; the 90-day rotation needs no client change | AUTH §4.2/§8.4 (AUTH-P-04); D-008 |
| TC-AUTH-028 | Web refresh cookie attributes | Integration + security | `Set-Cookie` has `HttpOnly`, `Secure` (outside localhost), `SameSite=Lax`, `Path=/auth`, host-only (no `Domain`), and `Max-Age` equal to the refresh TTL; not readable from JavaScript; absent from the JSON body | AUTH §8.1 (AUTH-P-07); SECURITY §6; D-008 |
| TC-AUTH-029 | CSRF origin check on cookie-driven endpoints | Security negative | A state-changing cookie-driven request with a missing or foreign `Origin`/`Referer` is rejected; an allowed origin is accepted | AUTH §8.1; SECURITY §6 |
| TC-AUTH-030 | CSRF double-submit token | Security negative | A missing or mismatched double-submit token is rejected; matching token + cookie + origin is accepted | AUTH §8.1; SECURITY §6 |
| TC-AUTH-031 | Per-account rate limit (5 per 15 min) | Security negative | The 6th failed attempt for one account within 15 min returns `429 AUTH_RATE_LIMITED`; the value is configuration, not hardcoded | D-022; API §7 |
| TC-AUTH-032 | Per-IP rate limit (20 per 15 min) | Security negative | The 21st attempt from one IP within 15 min across accounts returns `429 AUTH_RATE_LIMITED` | D-022; API §7 |
| TC-AUTH-033 | Lockout trigger (10 failures), duration (15 min), and release | Security negative | After 10 failures the account locks for 15 min; during lockout even correct credentials are refused with `429 AUTH_RATE_LIMITED` and `Retry-After`; afterwards a normal attempt is evaluated; no permanent lock | D-022; ADR-004 AUTH-P-11 |
| TC-AUTH-034 | Inactive account with valid credentials | Integration | `403 AUTH_ACCOUNT_DISABLED` only after the password verified | D-005; AUTH §7 (AUTH-P-12) |
| TC-AUTH-035 | Inactive account with wrong password | Security negative | Generic `401 AUTH_INVALID_CREDENTIALS`; the response does not reveal that the account is inactive | AUTH §7; D-019 |
| TC-AUTH-036 | Unknown email, rate limit not reached | Security negative | Generic `401`; dummy Argon2id verification keeps the timing shape comparable; never `403` | AUTH §4.3/§7; D-019 |
| TC-AUTH-037 | Admin reset response contains no secret | Integration | `204 No Content`, empty body; no temporary password, hash, or token in the response or headers | D-017; API §2/§7 |
| TC-AUTH-038 | Admin reset revokes every target session | Integration | Previously issued access and refresh tokens fail on next use with `AUTH_SESSION_REVOKED` | D-017; AUTH §4.6 |
| TC-AUTH-039 | Forced password change after reset | Integration | Login with the temporary password issues only a restricted session; protected endpoints return `403 AUTH_PASSWORD_CHANGE_REQUIRED` until the change completes | D-014/D-017; API §7 |
| TC-AUTH-040 | Stored credential is an Argon2id hash | Integration (DB) | Only an Argon2id hash (`m=19456, t=2, p=1`) is stored for passwords and temporary passwords; no plaintext anywhere | D-008/D-022; AUTH-P-05 |
| TC-AUTH-041 | Reset authorization and tenant scope | Security negative | Company Admin with `user:manage` resets a user in its tenant; a target in another tenant yields `404`; HR Admin or Manager without `user:manage` gets `403 AUTH_FORBIDDEN` | PERMISSION-MATRIX; D-015/D-017 |
| TC-AUTH-042 | Forced change completes and clears the flag | Integration | After `change-password`, `must_change_password` is false, the forced-change restriction is cleared, other session families are revoked, and the current family remains usable without a fresh login (D-034, TC-AUTH-050) | D-014/D-022; AUTH §4.6; D-034 |
| TC-AUTH-043 | Logout clears the cookie and revokes the session | Integration | `204`; `Set-Cookie` expires the refresh cookie; the old refresh token is rejected | AUTH §4.5 |
| TC-AUTH-044 | Access token `tid`/`sub` mismatch with the session | Security negative | Session revoked, `principal_mismatch` audited, `401` | AUTH §4.2/§7; TENANT NT-TEN-09 |
| TC-AUTH-045 | Web refresh without a cookie | Security negative | `401`; the server does not fall back to a body or header refresh token on web | AUTH §7 |
| TC-AUTH-046 | Mobile refresh through the body | Integration | The refresh token from the JSON body works; no cookie is set; the client stores it in platform secure storage | AUTH §6/§8.2; MOBILE-ARCHITECTURE |
| TC-AUTH-047 | Change password with a mismatched new-password confirmation | Integration | `422 VALIDATION_FAILED` (request validation, not a password-policy error); no password change | AUTH §7; D-022 |
| TC-AUTH-048 | Absolute session cap source and immutability | Integration | The session is rejected when now ≥ `absolute_expires_at`; the value is set at login and is unchanged by any number of rotations | AC-SYS-AUTH-17; AUTH §4.1/§4.5; TC-AUTH-022 |
| TC-AUTH-049 | Concurrent-refresh grace is bounded by `rotated_at` | Integration (concurrency) | A replay within 30 s of `rotated_at` returns the successor without revocation; after that window it is reuse and the family is revoked; a manipulated client clock cannot extend the grace | AC-SYS-AUTH-17; AUTH §4.4; TC-AUTH-024, TC-AUTH-025 |
| TC-AUTH-050 | Self-service password change with other active session families | Integration | All other session families of the user are revoked; the current authenticated family remains usable for access and refresh | AC-SYS-AUTH-18; D-034 |
| TC-AUTH-051 | Refresh from a family revoked by a password change | Integration | `401 AUTH_SESSION_REVOKED`; no new access or refresh token is issued | AC-SYS-AUTH-18; D-034 |
| TC-AUTH-052 | Inspect audit and logs after a password change | Security negative | The password change and the revocation count/reason are recorded with actor and tenant; no password, token, hash, cookie, or secret appears | AC-SYS-AUTH-18; D-034; AC-SYS-AUD-04 |
| TC-AUTH-053 | Absolute session expiry error code | Integration | At the cap the response is `401 AUTH_SESSION_REVOKED`, not an unregistered `AUTH_SESSION_EXPIRED`; re-login is required | AC-SYS-AUTH-17; D-034; TC-AUTH-022 |

### 5.10 Tenant isolation SYS contract (`TC-TEN-010`+)

Baseline: principal-only context; `AsyncLocalStorage` lifecycle; Prisma extension default-deny registry; `findUnique` rewrite; nested writes; parameterized raw SQL with an explicit tenant; transaction context; cross-tenant read/update/delete/approve → `404`; client tenant field → `400 TENANT_CONTEXT_FORBIDDEN`.

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-TEN-010 | Tenant context is principal-only on every endpoint | Security negative | No endpoint or DTO accepts `tenant_id`; a supplied value in body, query, or header is rejected with `400 TENANT_CONTEXT_FORBIDDEN`, even when it equals the caller's own tenant | TENANT §6; API §10; D-009 |
| TC-TEN-011 | Access-token tenant claim vs session tenant | Security negative | `tid=A` while the session/user belongs to B → rejected and the session revoked (NT-TEN-09) | TENANT §8.5; AUTH §4.2 |
| TC-TEN-012 | ALS context is request-scoped and isolated | Integration (concurrency) | Parallel tenant A and B requests never observe each other's context; a missing context throws and never means "all tenants" | TENANT §4.1/§4.2 |
| TC-TEN-013 | ALS context lifecycle | Integration | Context is set by the guard, survives async boundaries within the request, and is cleared when it ends; no leak to the next request or job | TENANT §4.1 |
| TC-TEN-014 | Default-deny model registry | Integration + architecture test | An unregistered tenant-owned model fails closed; the registry test proves every tenant-owned model is listed and each exemption is explicit and tested | TENANT §4.2; BACKEND §8.1 |
| TC-TEN-015 | `findUnique` rewrite | Integration | `findUnique({ where: { id } })` for a tenant B row under tenant A returns null/`404`; the rewrite cannot be bypassed by a unique-only `where` | TENANT §4.2 (TEN-OQ-01); BACKEND §8.1 |
| TC-TEN-016 | Nested `connect` to a foreign parent | Integration (DB) | Connecting a child to a tenant B parent under tenant A is rejected | TENANT §4.2/§5.2; NT-TEN-07 |
| TC-TEN-017 | Nested create with a foreign `tenant_id` | Integration | A nested write that specifies another `tenant_id` is rejected by the extension/FK; no B row is created | TENANT §4.2/§7 |
| TC-TEN-018 | Raw SQL is parameterized and explicitly tenant-scoped | Integration + review | An approved raw query binds the tenant from context (never client input) and returns only A rows; `$queryRawUnsafe` and string-concatenated SQL are absent | TENANT §8.2; BACKEND §8.3 |
| TC-TEN-019 | Tenant context inside interactive transactions | Integration | Tenant context is established before the transaction opens; `$transaction` uses the extended client; tenant filtering applies to every statement; no cross-tenant operation occurs in one transaction; a rollback leaves no partial write | TENANT §4.2 (TEN-P-04); BACKEND §8.1 |
| TC-TEN-020 | Cross-tenant read returns `404` | Integration | A direct UUID from tenant B is `404`, not `403`, with no data or existence hint | TENANT §6; API §10 |
| TC-TEN-021 | Cross-tenant update/delete is denied | Integration | Updating or deleting a tenant B row by id affects zero rows and returns `404`; B data is unchanged | TENANT §7; NT-TEN-02 |
| TC-TEN-022 | Cross-tenant approval is denied | Integration | Approving a tenant B leave request returns `404`/denied and no balance or status changes | TENANT §7; NT-TEN-04 |
| TC-TEN-023 | Upsert targeting a foreign id | Integration (DB) | The upsert cannot update the B row and does not create a B row | TENANT §7; NT-TEN-11 |
| TC-TEN-024 | Aggregates and dashboard are tenant-scoped | Integration | `count`, `aggregate`, `groupBy`, and the dashboard return only A totals | TENANT §6; NT-TEN-10 |
| TC-TEN-025 | No second unextended Prisma client | Architecture test | Exactly one extended client exists; an unextended client fails the lint/architecture check | TENANT §3/§7 |
| TC-TEN-026 | Background job without tenant context | Integration | The job fails closed and performs no unscoped query | TENANT §4.1/§7 (TEN-OQ-07) |
| TC-TEN-027 | Composite FK rejects a cross-tenant child | Integration (DB) | Inserting a child that points to a tenant B parent under A is rejected by the composite FK | TENANT §5.2; NT-TEN-06 |
| TC-TEN-028 | Self-hosted single-tenant parity | Integration | The same schema and extension apply; there is no `SINGLE_TENANT` bypass flag | TENANT §8.3 |
| TC-TEN-029 | Cross-tenant error is `404`, not `403` | Integration | A foreign identifier never leaks existence through status or message | TENANT §6; API §10 |
| TC-TEN-030 | Missing tenant context fails closed | Integration | A repository call without context throws; it never runs an unscoped query or defaults to a tenant | TENANT §7 |

### 5.11 Audit trail SYS contract (`TC-AUD-001`+)

Baseline: required fields; principal attribution; append-only with no update/delete; redaction (no tokens, plaintext passwords, precise coordinates, unnecessary PII); 365-day configurable retention pending legal verification.

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-AUD-001 | Audit record contains the required fields | Integration | A security/business event writes `tenant_id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, redacted `before`/`after`, `request_id`, `ip_hash`, `user_agent`, and `created_at` | DATABASE §4.4 (AUD-P-01); BACKEND §8.7 |
| TC-AUD-002 | Principal attribution | Integration | `actor_user_id` is the authenticated principal for USER actions; a client-supplied actor is ignored. System actions set `actor_type=SYSTEM`, leave `actor_user_id` null, and use a descriptive action name; they never use a synthetic UUID (ADR-004 AUD-P-02; DATABASE §4.4; BACKEND §8.10) | ADR-004 AUD-P-02; DATABASE §4.4; BACKEND §8.10 |
| TC-AUD-003 | Audit is append-only | Integration (DB) | The application role cannot UPDATE or DELETE `audit_logs`; no API exists to do so | DATABASE §9; D-008/D-024 |
| TC-AUD-004 | No secrets in audit payloads | Security negative | Login/reset/change-password rows contain no plaintext or temporary password, token, hash, or cookie | SECURITY §7/§8; D-017 |
| TC-AUD-005 | No precise location in audit payloads | Security negative | Attendance-related rows contain no precise coordinates, accuracy, or computed distance | SECURITY §9; D-023 |
| TC-AUD-006 | Redaction of unnecessary personal data | Security negative | `before`/`after` snapshots are redacted; leave reasons and other sensitive free text are not copied beyond what the action requires | BACKEND §8.7; SECURITY §9 |
| TC-AUD-007 | Configurable retention (365 days) | Integration + job | Rows older than the configured window are purged, newer rows are kept, and changing the configuration changes behavior without code change; legal sufficiency remains unverified | DATABASE §9; D-023 |
| TC-AUD-008 | Audit read is permission- and tenant-scoped | Security negative | `audit_log:read` is required; a tenant A user never sees tenant B rows | PERMISSION-MATRIX; DATABASE §4.4 |
| TC-AUD-009 | Audit atomicity with the business transaction | Integration | A rolled-back business change leaves no audit row; a committed change has its audit row in the same transaction | BACKEND §5.4/§8.7 |
| TC-AUD-010 | Authorization denials are audited | Integration | A denied request records actor, tenant, route/permission, outcome, and request id without personal data | AUTH §9; BACKEND §8.7 |
| TC-AUD-011 | Login-failure audit is safe | Security negative | The row contains no password and identifies the account only by hash or a known user id | AUTH §9 |
| TC-AUD-012 | Audit purge does not touch business records | Integration + job | The purge affects only expired audit rows, is idempotent, and records counts only | DATABASE §9 |
| TC-AUD-013 | Direct tamper attempt is rejected | Integration (DB) | A direct UPDATE/DELETE (or trigger-bypass attempt) fails; the trail is immutable | DATABASE §9 |

### 5.12 Work-location and company-settings permissions (`TC-WL-001`+, `TC-SET-001`+)

Baseline: work-location identity is controlled by `work_location:manage`; attendance policy by `attendance_config:manage`; company settings by `company_settings:manage`; password reset by `user:manage`.

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-WL-001 | `work_location:manage` creates/updates location identity | Integration | Company Admin can create/update name, coordinates, and IANA timezone via `PATCH /work-locations/{id}` | PERMISSION-MATRIX §3/§4; ADR-004; API `/work-locations` |
| TC-WL-002 | Missing `work_location:manage` | Security negative | HR Admin, Manager, and Employee cannot modify location identity → `403 AUTH_FORBIDDEN` | PERMISSION-MATRIX |
| TC-WL-003 | `attendance_config:manage` updates attendance policy | Integration | Radius, accuracy threshold, grace, schedule, and working days are updatable by the holder via `PATCH /work-locations/{id}/attendance-policy` | PERMISSION-MATRIX; ADR-004; D-006 |
| TC-WL-004 | The two permissions are not interchangeable | Security negative | A holder of only `work_location:manage` cannot change policy fields; a holder of only `attendance_config:manage` cannot change location identity | PERMISSION-MATRIX (M-07) |
| TC-WL-005 | Read access to work locations | Integration | Read is allowed for `work_location:manage` or `attendance_config:manage` per ADR-004; API §3 currently lists `employee:manage` or `attendance_config:manage`. The contract owner must reconcile before this test can pass; a role with neither is denied | ADR-004; API §3 (conflict, see §8) |
| TC-WL-006 | Tenant scoping on locations | Integration | A tenant B location id under tenant A → `404`; no update occurs | TENANT §6; D-009 |
| TC-WL-007 | Location validation | Integration | Invalid coordinates, unknown IANA timezone, radius ≤ 0, or negative grace → `422 VALIDATION_FAILED` | API §6; DATABASE §4.7 |
| TC-WL-008 | Effective policy resolution | Integration | A location override wins over the tenant default; NULL falls back; behavior is configurable | DATABASE §4.7; D-006 |
| TC-WL-009 | Client-supplied tenant on location endpoints | Security negative | `400 TENANT_CONTEXT_FORBIDDEN` | TENANT §6 |
| TC-WL-010 | Location change is audited | Integration | Actor, tenant, redacted before/after, and outcome are recorded | BACKEND §8.7 |
| TC-SET-001 | `company_settings:manage` reads and updates settings | Integration | Company Admin gets `200` and can update allowed fields | PERMISSION-MATRIX; API `/company-settings` |
| TC-SET-002 | Missing permission | Security negative | HR Admin, Manager, and Employee get `403 AUTH_FORBIDDEN` for read and write | PERMISSION-MATRIX |
| TC-SET-003 | Tenant scoping | Integration | Settings are always the principal tenant; a foreign id/path → `404`; B settings are never read or written | TENANT §6 |
| TC-SET-004 | Client-supplied tenant | Security negative | `tenant_id` in body/query/header → `400 TENANT_CONTEXT_FORBIDDEN` | TENANT §6 |
| TC-SET-005 | Validation | Integration | Invalid timezone, negative numeric values, or unknown fields → `422`; the whitelist rejects extras | API §6 |
| TC-SET-006 | Configuration takes effect | Integration | Changing attendance defaults or annual leave entitlement changes behavior without code change | D-006/D-007 |
| TC-SET-007 | Permission separation | Security negative | `company_settings:manage` grants neither `user:manage` nor `attendance_config:manage` | PERMISSION-MATRIX |
| TC-SET-008 | Settings changes are audited | Integration | Actor, tenant, redacted before/after, and outcome are recorded | BACKEND §8.7 |
| TC-SET-009 | Unauthenticated access | Security negative | `401 AUTH_UNAUTHENTICATED` | API §7 |

### 5.13 Concurrency and idempotency

These cases complete the concurrency subset referenced by §5.5 and §5.9. Authentication concurrency is defined once in §5.9 as `TC-AUTH-024` (simultaneous refresh inside the 30-second grace), `TC-AUTH-025` (simultaneous refresh outside the grace), and `TC-AUTH-026` (refresh reuse outside grace after rotation). Leave concurrency scenarios are defined here as `TC-LEV-034`–`036`.

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-LEV-034 | Double approval of the same PENDING request by two approvers | Integration (row locks) | Exactly one approval commits; the second gets `LEV_INVALID_STATE` or a revalidated rejection; `pending_days` decreases once and `used_days` increases once; one ledger entry set; balance never negative | AC-LEV-013, AC-LEV-016; DATABASE §8.4 |
| TC-LEV-035 | Pending release exactly once under concurrent reject/cancel or retries | Integration (ledger) | `pending_days` is released once, `used_days` is unchanged, a single `reject:`/`cancel:` ledger key exists, and available balance is correct | AC-LEV-005, AC-LEV-010, AC-LEV-018; D-018; DATABASE §8.4 |
| TC-LEV-036 | Approved cancellation exactly once under concurrent requests | Integration (ledger) | Only the unused portion is returned once, the `cancel-approved:` key exists once, and one effective audit entry is recorded per cancellation | AC-LEV-009, AC-LEV-019; D-024 |

### 5.14 Slice 1 SYS contract (`TC-SYS-001`+)

Acceptance-level scenarios for [[SLICE-001-SYS-EMP-WEB]] (AC-SLICE-01 … AC-SLICE-09, AC-SYS-AUTH-01 … AC-SYS-AUTH-18, AC-SYS-TEN-01 … AC-SYS-TEN-09). They are a slice view of the SYS contract already catalogued in §5.9–§5.12. Use the cross-referenced cases and approved decisions for expected values, and [[TASK-QA-001]] for current results.

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-SYS-001 | Web login with canonical company code when the email belongs to one tenant | Integration + web | Success; Web session established; tenant resolved from the principal | D-049; D-050; TC-AUTH-001 |
| TC-SYS-002 | Web login with company code when the email matches multiple tenants | Integration + web | Success for the selected tenant only | D-019; AUTH §4.3; TC-AUTH-002 |
| TC-SYS-003 | Submit an email present in multiple tenants without company code | Security negative | `400 COMPANY_CODE_REQUIRED`; no tenant name or membership disclosed | D-049; TC-AUTH-003 |
| TC-SYS-004 | Unknown email, wrong password, and unknown company code | Security negative | Identical generic `401` shape; no tenant/user existence disclosure | D-019; TC-AUTH-004, TC-AUTH-036 |
| TC-SYS-005 | Access token after its configured lifetime | Integration | `401 AUTH_TOKEN_EXPIRED`; one refresh restores access; no silent extension | AC-SYS-AUTH-01; TC-AUTH-020 |
| TC-SYS-006 | Refresh rotation | Integration | Old refresh token stops working; successor works; `sid` (= `sessions.family_id`) is unchanged; only the hash is stored | AC-SYS-AUTH-02; TC-AUTH-016, TC-AUTH-023 |
| TC-SYS-007 | Concurrent refresh inside the 30-second grace | Integration (concurrency) | Both succeed with the same immediate successor credential and unchanged `sid`. There is one successor and one active tip. The retry preserves the committed timestamps, expiry and revocation state. | AC-SYS-AUTH-03; TC-AUTH-024; D-057 |
| TC-SYS-008 | Refresh reuse outside the grace | Integration | `401 AUTH_TOKEN_REUSED`; the family (`sid`) and session are revoked; `token.reuse_detected` audited | AC-SYS-AUTH-04; TC-AUTH-025, TC-AUTH-026 |
| TC-SYS-009 | Refresh after the 30-day absolute session cap | Integration | Refused (`AUTH_SESSION_REVOKED`); re-login required regardless of the sliding window | AC-SYS-AUTH-05; TC-AUTH-022 |
| TC-SYS-010 | Logout | Integration + web | `204`; refresh cookie expired; the old refresh token is rejected | AUTH §4.5; TC-AUTH-017, TC-AUTH-043 |
| TC-SYS-011 | Admin-assisted password reset | Integration | `204 No Content`, empty body and headers; no temporary password, hash, or token; Argon2id hash stored | D-017; AC-SYS-AUTH-13; TC-AUTH-010, TC-AUTH-037, TC-AUTH-040 |
| TC-SYS-012 | Admin reset revokes every target session | Integration | Previously issued access and refresh tokens fail on next use | D-017; TC-AUTH-038 |
| TC-SYS-013 | Forced change after reset, then completion | Integration + web | Protected endpoints `403 AUTH_PASSWORD_CHANGE_REQUIRED` until changed; afterwards the flag clears and normal login works | D-014, D-017; TC-AUTH-039, TC-AUTH-042 |
| TC-SYS-014 | Reset authorization and tenant scope | Security negative | `user:manage` holder resets in-tenant; HR Admin/Manager get `403`; a foreign-tenant target is `404` | PERMISSION-MATRIX; NT-13; TC-AUTH-041 |
| TC-SYS-015 | Per-account rate limit | Security negative | The 6th failed attempt within 15 min returns `429 AUTH_RATE_LIMITED`; threshold is configuration | AC-SYS-AUTH-09; D-022; TC-AUTH-031 |
| TC-SYS-016 | Per-IP rate limit | Security negative | The 21st attempt from one IP within 15 min returns `429 AUTH_RATE_LIMITED` | AC-SYS-AUTH-11; D-022; TC-AUTH-032 |
| TC-SYS-017 | Lockout trigger, duration, and release | Security negative | After 10 failures the account locks 15 min (`429` + `Retry-After`, even with correct credentials), then a normal attempt is evaluated; no permanent lock | AC-SYS-AUTH-10; D-022; TC-AUTH-033 |
| TC-SYS-018 | Inactive account with the correct password | Integration | `403 AUTH_ACCOUNT_DISABLED` only after the password verifies | AC-SYS-AUTH-08; D-005; TC-AUTH-034 |
| TC-SYS-019 | Inactive account with a wrong password | Security negative | Generic `401 AUTH_INVALID_CREDENTIALS`; the inactive state is not revealed | AC-SYS-AUTH-07; TC-AUTH-035 |
| TC-SYS-020 | Web refresh cookie with missing/foreign Origin or CSRF token | Security negative | Request rejected; cookie not honored; allowed origin + matching double-submit token accepted | AC-SYS-AUTH-12; TC-AUTH-028, TC-AUTH-029, TC-AUTH-030 |
| TC-SYS-021 | Client supplies `tenant_id` in body, query, or header | Security negative | `400 TENANT_CONTEXT_FORBIDDEN`, even when it equals the caller's tenant; principal remains authoritative | AC-SYS-TEN-02; D-009; TC-TEN-001, TC-TEN-002, TC-TEN-010 |
| TC-SYS-022 | Cross-tenant read or update by direct id | Integration | `404` / zero rows; no tenant B data returned or changed; no existence hint | AC-SYS-TEN-01; D-009; TC-TEN-020, TC-TEN-021 |
| TC-SYS-023 | Prisma extension default-deny, `findUnique` rewrite, and registry test | Integration + architecture test | Unregistered tenant-owned model fails closed; unique-only `where` cannot bypass; every tenant-owned model is registered | AC-SYS-TEN-05; TC-TEN-014, TC-TEN-015, TC-TEN-025 |
| TC-SYS-024 | Raw-SQL guard | Integration + review | Approved raw SQL is parameterized and tenant-bound from context; `$queryRawUnsafe` and string concatenation are absent | AC-SYS-TEN-06; TC-TEN-018 |
| TC-SYS-025 | AsyncLocalStorage under concurrent tenants | Integration (concurrency) | Parallel A and B requests never observe each other's context; no leak across async boundaries | AC-SYS-TEN-07; TC-TEN-012, TC-TEN-013 |
| TC-SYS-026 | Repository call without tenant context | Integration | Fails closed; never runs an unscoped query or defaults to a tenant | AC-SYS-TEN-04; TC-TEN-030 |
| TC-SYS-027 | Nested `connect`/create targeting a foreign parent | Integration (DB) | Rejected by the extension/composite FK; no cross-tenant row | AC-SYS-TEN-03; TC-TEN-016, TC-TEN-017, TC-TEN-027 |
| TC-SYS-028 | Company Admin and HR Admin hold `employee:manage` | Integration | Create/read/update tenant-wide allowed; delete never allowed | AC-SLICE-05; PERMISSION-MATRIX §4 |
| TC-SYS-029 | Manager holds `employee:read:team` + `employee:read:own` only | Integration | Direct-report detail allowed; non-report/peer denied; no create/edit/status; no tenant-wide list unless OQ-FE-14/OQ-EMP-12 confirm it | AC-SLICE-05; D-015; PERMISSION-MATRIX; NT-18 |
| TC-SYS-030 | Employee holds `employee:read:own` only | Integration | Own record returned; another employee's record denied/`404`; no tenant-wide read | AC-SLICE-05; PERMISSION-MATRIX; NT-17 |
| TC-SYS-031 | `DELETE /employees/{id}` | Security negative | Route absent (`404`/`405`); OpenAPI has no employee delete operation; the row remains | AC-SLICE-06; AC-EMP-008; NT-19; TC-EMP-033 |
| TC-SYS-032 | `employee:manage` holder without `user:manage` tries to create/change an account, role, link, or password | Security negative | Denied; employee endpoints cannot escalate to user administration | AC-SLICE-05; BRULE-EMP-010; AC-EMP-018; TC-EMP-034 |
| TC-SYS-033 | Unauthenticated request to a protected endpoint | Security negative | `401 AUTH_UNAUTHENTICATED` | AC-EMP-API-011; NT-08; TC-AUTH-018 |
| TC-SYS-034 | Audit and application logs after login, reset, reuse, and tenant denial | Security negative | No password, temporary password, token, hash, cookie, or precise location; actor is the verified principal | AC-SYS-AUD-04, AC-SYS-AUD-06; D-017, D-023 |
| TC-SYS-035 | Access-token `tid`/`sub` disagree with the stored session | Security negative | Session revoked; `principal_mismatch` audited; `401` | AC-SYS-TEN-09; TC-AUTH-044, TC-TEN-011 |
| TC-SYS-036 | HR Admin with `user:provision` provisions an Employee account for an existing employee | Integration | Account created and linked through `users.employee_id`; role is Employee; tenant from the principal; provisioning audited | D-029; AC-SLICE-05; FRONTEND §6.1 |
| TC-SYS-037 | `user:provision` attempts to assign Company Admin, HR Admin, or Manager | Security negative | `403 AUTH_FORBIDDEN`; no account or role change | D-029; PERMISSION-MATRIX; AC-EMP-023 |
| TC-SYS-038 | HR Admin with `user:provision` attempts unrestricted user administration (change a role, reset another user's password, manage arbitrary accounts) | Security negative | Denied; `user:provision` is narrower than `user:manage`; Company Admin keeps full `user:manage` | D-029 |
| TC-SYS-039 | `user:provision` targets a tenant B employee, or the client sends `tenant_id` | Security negative | Foreign target `404`; client tenant `400 TENANT_CONTEXT_FORBIDDEN`; no cross-tenant link | D-029; D-009 |
| TC-SYS-040 | Inspect the audit event after provisioning | Security negative | Row records actor, tenant, target employee, assigned Employee role, and outcome; no password, token, or hash | D-029; AC-SYS-AUD-04 |
| TC-SYS-041 | Manager reads a direct report's detail | Integration | `200`, read-only, through `employee:read:team` | D-031; D-015; AC-EMP-010 |
| TC-SYS-042 | Manager lists only their own employee record | Integration/security | `200` with only the Manager's linked employee record in the principal's tenant. Search, status/department filters and cursor pagination cannot expose another employee in either tenant. A Manager without a linked employee receives an empty page. | D-031/D-058; AC-EMP-026 |
| TC-SYS-043 | Manager reads a peer, superior, or another manager's direct report | Security negative | Denied/`404`; no data returned | D-031; AC-EMP-011; NT-18 |
| TC-SYS-044 | Inspect audit rows after login, failure, and an employee change | Security negative | No raw IP address; only the documented `ip_hash`; no raw-IP field is persisted in audit | D-033; AUD-P-01; SECURITY §7 |
| TC-SYS-045 | Inspect session rows and their schema after login/refresh | Integration (DB) | No raw IP persisted; `sessions.ip_hash` and `audit_logs.ip_hash` use the same keyed HMAC-SHA-256 representation, so investigation correlation remains possible | D-033; AUTH-P-13 |
| TC-SYS-046 | Same client IP twice, then a different IP | Integration | Same keyed hash for the same IP; a different hash for a different IP; the hash is keyed and not reversible | D-033 |
| TC-SYS-047 | Inspect application logs after login/refresh/failure | Security negative | No raw IP address in logs; at most the same non-reversible hash | D-033 |
| TC-SYS-048 | Company Admin with `user:manage` but without `user:provision` calls `POST /employees/{id}/account` | Security negative | `403 AUTH_FORBIDDEN`; provisioning requires `user:provision`; Company Admin uses the separate user-administration surface | AC-EMP-027; AC-EMP-API-016; D-029 |
| TC-SYS-049 | Provision an account when the employee already has one, or with a duplicate tenant login email | Integration | `409 EMP_USER_ALREADY_LINKED` for an existing account; `409 USER_DUPLICATE_EMAIL` for a duplicate email; no second link | AC-EMP-API-017; D-029 |

### 5.15 Slice 1 EMP identity (`TC-EMP-001`+)

Employee identity API for [[SRS-EMPLOYEE]] (`FR-EMP-001` … `FR-EMP-019`, `AC-EMP-001` … `AC-EMP-027`) and [[API-CONTRACT]] §13 (`AC-EMP-API-001` … `AC-EMP-API-018`), with two tenants (A, B) and synthetic data. Expected HTTP values follow the contract. Where the SRS and contract disagree, the row says so and §8 records the conflict.

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-EMP-001 | HR Admin creates an employee with valid required fields | Integration | `201`; row stored with `tenant_id = A`; appears in the list; `employee.created` audit with principal actor | AC-EMP-001; AC-EMP-API-001; AC-EMP-BE-001 |
| TC-EMP-002 | Create without `status` | Integration | Stored as `ACTIVE` | AC-EMP-020; AC-EMP-API-004 |
| TC-EMP-003 | Create with `status = RESIGNED` or `INACTIVE` | Integration | `422 VALIDATION_FAILED`; no row | AC-EMP-019; AC-EMP-BE-017 |
| TC-EMP-004 | Create with `status = PROBATION` or `CONTRACT` | Integration | Accepted and stored | FR-EMP-001; BRULE-EMP-004 |
| TC-EMP-005 | Create with missing required fields, invalid email, or invalid `join_date` | Integration | `422` with field-level `errors[]`; no row | AC-EMP-002; AC-EMP-API-005; V-EMP-05a, V-EMP-06 |
| TC-EMP-006 | Create with an unknown `status` value | Integration | `422 VALIDATION_FAILED`; no row | AC-EMP-014; V-EMP-07a |
| TC-EMP-007 | Duplicate `employee_no` in tenant A | Integration | `409 EMP_DUPLICATE_EMPLOYEE_NO`; no second row | AC-EMP-003; AC-EMP-API-002; AC-EMP-BE-002 |
| TC-EMP-008 | Same `employee_no` exists only in tenant B; create in A | Integration | Succeeds in A; per-tenant uniqueness respected | AC-EMP-BE-003; FR-EMP-002 |
| TC-EMP-009 | Duplicate non-null email, and repeated `NULL` email | Integration | Non-null duplicate `409 EMP_DUPLICATE_EMAIL`; multiple `NULL` allowed | AC-EMP-021; AC-EMP-API-003 |
| TC-EMP-010 | Malformed create: bad JSON, bad UUID syntax, unknown property (including `user_id`) | Integration | `400`; no row written | V-EMP-03a; AC-EMP-API-005, AC-EMP-API-013 |
| TC-EMP-011 | Create/update with `manager_id` equal to the employee id | Integration | Rejected `EMP_MANAGER_SELF`; no change. **HTTP status conflict:** SRS V-EMP-08a says `400`, API registry and OpenAPI say `422` (see §8) | AC-EMP-013; AC-EMP-API-009; AC-EMP-BE-016 |
| TC-EMP-012 | Manager assignment that forms a reporting cycle (A→B→A) | Integration | Rejected `EMP_MANAGER_CYCLE`; no change | AC-EMP-013; FR-EMP-010 |
| TC-EMP-013 | Create/update with a department, position, location, manager, or account from tenant B or inactive | Integration | Rejected `EMP_INVALID_REFERENCE` (or `404` per BACKEND §5.6.4); no row written. **Status conflict recorded in §8** | AC-EMP-005; V-EMP-09; AC-EMP-BE-006 |
| TC-EMP-014 | Link an account already linked to another employee | Integration | `409 EMP_USER_ALREADY_LINKED`; no double link | AC-EMP-012; AC-EMP-BE-008 |
| TC-EMP-015 | Create employee + account where account creation fails | Integration | Whole transaction rolls back; no employee row | AC-EMP-BE-007; FR-EMP-009 |
| TC-EMP-016 | Client sends `tenant_id` on create/update | Security negative | `400 TENANT_CONTEXT_FORBIDDEN`; nothing written to B | AC-EMP-BE-005; V-EMP-15; FR-EMP-013 |
| TC-EMP-017 | HR Admin lists employees | Integration | Only tenant A rows; tenant-wide scope | AC-EMP-017; FR-EMP-013 |
| TC-EMP-018 | Cursor pagination: 25 rows, `limit = 20`, then next; `limit = 101` | Integration | Two pages (20 + 5), no duplicates/gaps; `limit = 101` → `422 VALIDATION_FAILED` | AC-EMP-015; AC-EMP-API-006; AC-EMP-BE-011, AC-EMP-BE-012 |
| TC-EMP-019 | List with `search`, `status`, and `department_id` filters | Integration | Only matching rows; filters combine with AND; still tenant-scoped | AC-EMP-015; FR-EMP-003; BRULE-EMP-001 |
| TC-EMP-020 | List with an invalid/opaque cursor | Integration | Rejected. **Status conflict:** SRS V-EMP-13 says `422`, BACKEND §5.6.9 says `400` (see §8) | AC-EMP-015; V-EMP-13 |
| TC-EMP-021 | Detail via `employee:manage` | Integration | `200` for a same-tenant employee | FR-EMP-004 |
| TC-EMP-022 | Employee reads own record | Integration | `200`; only own data | AC-EMP-009; FR-EMP-007 |
| TC-EMP-023 | Manager reads a direct report | Integration | `200`, read-only | AC-EMP-010; FR-EMP-008 |
| TC-EMP-024 | Manager reads a non-report, peer, or superior | Security negative | Denied/`404`; no data | AC-EMP-011; FR-EMP-008; NT-18 |
| TC-EMP-025 | Detail by cross-tenant or unknown id | Integration | `404 NOT_FOUND`; no existence disclosure | AC-EMP-004; AC-EMP-API-007; AC-EMP-BE-004 |
| TC-EMP-026 | Update identity/contact fields | Integration | `200`; allowed fields change; `updated_at` changes; `employee.updated` audited | AC-EMP-006; FR-EMP-005; AC-EMP-BE-015 |
| TC-EMP-027 | Status change to `RESIGNED`/`INACTIVE` | Integration | `200`; `deactivated_at` set; row and history retained; linked user sessions revoked | AC-EMP-007; FR-EMP-006; AC-EMP-BE-013 |
| TC-EMP-028 | Disallowed status transition | Integration | `409 EMP_INVALID_STATUS_TRANSITION`; status, `deactivated_at`, account, and session unchanged | AC-EMP-014; V-EMP-07c; AC-EMP-BE-018 |
| TC-EMP-029 | Update `employee_no` or `user_id` | Integration | `400` (immutable/unknown property); no change | AC-EMP-API-014; AC-EMP-API-013 |
| TC-EMP-030 | Update to a duplicate email, invalid reference, or invalid field value | Integration | `409` for duplicate email; `422` for semantic/reference errors; no partial write | AC-EMP-021; V-EMP-05b, V-EMP-09 |
| TC-EMP-031 | Malformed update (bad type, unknown field, invalid JSON) | Integration | `400`; no change | V-EMP-03a |
| TC-EMP-032 | Audit and logs after create/update/status | Security negative | Whitelist snapshot only; no email, phone, address, birth date, password, token, or hash; actor/tenant/action/entity present | AC-EMP-016; FR-EMP-014, FR-EMP-016; BRULE-EMP-008 |
| TC-EMP-033 | `DELETE /employees/{id}` | Security negative | `404`/`405`; no hard delete; row remains | AC-EMP-008; AC-EMP-API-010; AC-EMP-BE-014; NT-19 |
| TC-EMP-034 | `employee:manage` holder tries to change role, account, link, or password | Security negative | Denied; `employee:manage` does not imply `user:manage` | AC-EMP-018; BRULE-EMP-010 |
| TC-EMP-035 | Unauthenticated employee request | Security negative | `401 AUTH_UNAUTHENTICATED` | V-EMP-01; AC-EMP-API-011 |
| TC-EMP-036 | Authenticated principal without any employee permission | Security negative | `403 AUTH_FORBIDDEN` | V-EMP-02; AC-EMP-API-011 |
| TC-EMP-037 | Concurrent update of the same employee | Integration (concurrency) | **Blocked:** optimistic-concurrency behavior is OQ-EMP-07 | Open |
| TC-EMP-038 | Status transition or rehire (for example ACTIVE → PROBATION → RESIGNED → ACTIVE) | Integration | **Blocked / not tested:** complex transition and rehire behavior is deferred pending OQ-EMP-04 and D-030; no transition beyond approved basic create/profile management is asserted; the issue register owns it | D-030; OQ-EMP-04 |
| TC-EMP-039 | Send `user_id` or an `account` object on employee create/update | Integration | `400` (unknown/immutable property); account linking is a separate `user:provision` (Employee role) or `user:manage` (Company Admin) path, not an employee field | FR-EMP-009; AC-EMP-API-013; D-029 |

### 5.16 Slice 1 web EMP identity (`TC-WEB-EMP-001`+)

Next.js pages from [[FRONTEND-ARCHITECTURE]] §6.1. The backend remains authoritative for permissions. See [[TASK-QA-001]] for execution status.

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-WEB-EMP-001 | Web login with company code | Web E2E | Session established; employee pages reachable for the selected tenant | AC-SLICE-01; D-019 |
| TC-WEB-EMP-002 | Web login with unique email and omitted company code | Web E2E | Company code required; no session established | AC-SLICE-01; D-049 |
| TC-WEB-EMP-003 | Web login with email present in multiple tenants and omitted company code | Web E2E/security | Company code required; UI does not list tenants or confirm membership | D-049 |
| TC-WEB-EMP-004 | Inactive account login | Web E2E/security | Generic credential error, or the disabled message only after valid credentials; no existence disclosure | D-005; AC-SYS-AUTH-07/08 |
| TC-WEB-EMP-005 | Forced change after admin reset | Web E2E | User lands on the change-password screen and cannot reach employee pages until the change completes | AC-SLICE-03; D-014, D-017 |
| TC-WEB-EMP-006 | Logout | Web E2E | Session cleared; redirect to login; browser Back does not restore an authenticated page | AC-SLICE-02 |
| TC-WEB-EMP-007 | Employee list page | Web E2E | Tenant rows only; filters (`status`, `department_id`, `search`) and cursor next/back work; no personal data in the table | AC-SLICE-06; FR-EMP-003; AC-EMP-015 |
| TC-WEB-EMP-008 | Create employee form | Web E2E | `201` → navigate to detail; list invalidated; audit created | AC-SLICE-06; AC-EMP-001 |
| TC-WEB-EMP-009 | Create form errors | Web E2E | `400`/`409`/`422` mapped to field or form errors; input preserved; no record created | AC-SLICE-06; V-EMP-03a/03b/04 |
| TC-WEB-EMP-010 | Detail page | Web E2E | Identity, employment, contact, and personal groups rendered; contact/personal data absent from the list | FR-EMP-004; FR-EMP-016 |
| TC-WEB-EMP-011 | Edit form | Web E2E | Only changed fields sent; `employee_no` and `join_date` read-only; success refetches detail/list | AC-EMP-006; AC-EMP-API-014 |
| TC-WEB-EMP-012 | Status change dialog | Web E2E | Target status named; deactivation explained as non-delete; `409` shown without optimistic row merge | AC-EMP-007, AC-EMP-014 |
| TC-WEB-EMP-013 | Manager direct-report view | Web E2E | Read-only detail of a direct report; no create/edit/status; list only if OQ-FE-14 is confirmed | PERMISSION-MATRIX; D-015; OQ-FE-14 |
| TC-WEB-EMP-014 | Employee opens a Karyawan URL on web | Web E2E/security | No web surface; denied/redirected; own profile remains ESS/mobile | PERMISSION-MATRIX; D-010 |
| TC-WEB-EMP-015 | Cross-tenant or unknown employee id in the URL | Web E2E/security | Generic not-found state; the UI does not differentiate the two cases | D-009; AC-EMP-004 |
| TC-WEB-EMP-016 | Token storage, cookie, CSRF, and expiry | Web E2E/security | No token in `localStorage`; refresh cookie `HttpOnly`; CSRF header on mutations; expired access token refreshes once | AC-SLICE-02; D-008; TC-WEB-006, TC-AUTH-028 |
| TC-WEB-EMP-017 | Full slice journey | Web E2E | login → employee list → create → detail → edit → status change → logout, with audit rows and no cross-tenant data | AC-SLICE-01…07 |
| TC-WEB-EMP-018 | Manager navigation | Web E2E | Karyawan shows only the Manager's own record. A direct report's detail remains reachable read-only. Create, edit and status controls are absent. | D-031/D-058; PERMISSION-MATRIX |
| TC-WEB-EMP-019 | HR Admin provisions an Employee account from employee detail | Web E2E | Provision action is shown with `user:provision`; the role is fixed to Employee with no role selector; the success state shows no password or token; the audit row exists | D-029 |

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
| Unauthenticated | TC-AUTH-018, TC-ROLE-004, TC-SET-009 |
| Refresh reuse / concurrent refresh | TC-AUTH-024, TC-AUTH-025, TC-AUTH-026 |
| Rate limit / lockout | TC-AUTH-031, TC-AUTH-032, TC-AUTH-033 |
| CSRF / cookie hardening | TC-AUTH-028, TC-AUTH-029, TC-AUTH-030 |
| JWT algorithm / `kid` confusion | TC-AUTH-027 |
| Disabled-account non-disclosure | TC-AUTH-034, TC-AUTH-035, TC-AUTH-036 |
| Cross-tenant write / approve | TC-TEN-020 … TC-TEN-023 |
| Extension / raw-SQL bypass | TC-TEN-014 … TC-TEN-018, TC-TEN-025 |
| Audit tamper | TC-AUD-003, TC-AUD-013 |
| Permission separation | TC-WL-004, TC-SET-002, TC-SET-007 |
| Slice 1 auth (login, refresh, reset, forced change) | TC-SYS-001 … TC-SYS-020 |
| Slice 1 tenant / extension / raw SQL | TC-SYS-021 … TC-SYS-027, TC-SYS-035 |
| Employee authorization and no-escalation | TC-SYS-028 … TC-SYS-032, TC-EMP-024, TC-EMP-033, TC-EMP-034, TC-EMP-036 |
| Employee duplicates / validation | TC-EMP-007, TC-EMP-009, TC-EMP-010, TC-EMP-030, TC-EMP-031 |
| Employee cross-tenant | TC-EMP-013, TC-EMP-016, TC-EMP-025 |
| Web EMP permission gating | TC-WEB-EMP-013, TC-WEB-EMP-014, TC-WEB-EMP-015 |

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
| AC-LEV-005 | TC-LEV-005, TC-LEV-035 |
| AC-LEV-006 | TC-LEV-006 |
| AC-LEV-007 | TC-LEV-007 |
| AC-LEV-008 | TC-LEV-008 |
| AC-LEV-009 | TC-LEV-009, TC-LEV-036 |
| AC-LEV-010 | TC-LEV-010, TC-LEV-035 |
| AC-LEV-011 | TC-LEV-011 |
| AC-LEV-012 | TC-LEV-012 |
| AC-LEV-013 | TC-LEV-013, TC-LEV-034 |
| AC-LEV-014 | TC-LEV-014 |
| AC-LEV-015 | TC-LEV-015 |
| AC-LEV-016 | TC-LEV-016 |
| AC-LEV-017 | TC-LEV-017 |
| AC-LEV-018 | TC-LEV-018, TC-LEV-035 |
| AC-LEV-019 | TC-LEV-019, TC-LEV-036 |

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

Re-verified 2026-12-18 against the current SRS revisions. This revision adds the SRS-EMPLOYEE mapping (§7.6) and its Slice 1 scenarios; the attendance and leave mappings are unchanged.

| Source | Items | Orphans |
|---|---|---|
| SRS-ATTENDANCE | 14 FR, 15 AC | None |
| SRS-LEAVE | 16 FR, 19 AC | None |
| SRS-EMPLOYEE | 19 FR, 27 AC | None (see §7.6) |
| BRD-ATTENDANCE | 12 BRULE | None |
| BRD-LEAVE | 16 BRULE | None |
| AUTHENTICATION-ARCHITECTURE | SYS auth contract | None (TC-AUTH-020 … TC-AUTH-046; Slice 1 view TC-SYS-001 … TC-SYS-020) |
| TENANT-ISOLATION-ARCHITECTURE | SYS tenant contract | None (TC-TEN-010 … TC-TEN-030; Slice 1 view TC-SYS-021 … TC-SYS-027, TC-SYS-035) |
| SECURITY-DESIGN / DATABASE-DESIGN audit | Audit contract | None (TC-AUD-001 … TC-AUD-013) |
| PERMISSION-MATRIX | Work-location, settings, reset permissions | None (TC-WL-001 … TC-WL-010, TC-SET-001 … TC-SET-009) |
| PERMISSION-MATRIX | Employee manage/read-own/read-team/no-delete/no-escalation | None (TC-SYS-028 … TC-SYS-032, TC-EMP-021 … TC-EMP-024, TC-EMP-033, TC-EMP-034) |

`BRULE-LEV-014` is a configuration-policy rule, not a functional behavior; it is verified by TC-LEV-032 (configuration test) rather than an acceptance criterion, as noted in [[SRS-LEAVE]] §14. No orphan FR, AC, BRULE, SYS contract area, or negative family was found. This is a mapping result only; no scenario has been run.

### 7.5 SYS contract traceability

Every SYS baseline item maps to at least one scenario. "Source" is the controlling contract section, not proof that the parameter is already recorded there (see §8 and §12).

| SYS area | Source contract | Scenarios |
|---|---|---|
| Token lifetimes and rotation | AUTH §4.1, §4.4; D-008 | TC-AUTH-016, TC-AUTH-020 … TC-AUTH-026 |
| JWT signing and `kid` rotation | AUTH §4.2, §8.4 | TC-AUTH-027 |
| Web cookie and CSRF | AUTH §8.1; SECURITY §6 | TC-AUTH-028, TC-AUTH-029, TC-AUTH-030 |
| Rate limiting and lockout | D-022; API §7 | TC-AUTH-031, TC-AUTH-032, TC-AUTH-033 |
| Disabled-account semantics | AUTH §7; D-005 | TC-AUTH-034, TC-AUTH-035, TC-AUTH-036 |
| Admin reset and forced change | D-014, D-017; API §2 | TC-AUTH-010 … TC-AUTH-014, TC-AUTH-037 … TC-AUTH-042 |
| Session revocation and logout | AUTH §4.5, §4.6 | TC-AUTH-012, TC-AUTH-017, TC-AUTH-038, TC-AUTH-043 |
| Principal/tenant consistency | AUTH §4.2; TENANT §8.5 | TC-AUTH-044, TC-TEN-011 |
| Refresh transport (web vs mobile) | AUTH §6, §8.2 | TC-AUTH-045, TC-AUTH-046, TC-MOB-007 |
| Argon2id storage | D-008, D-022 | TC-AUTH-014, TC-AUTH-040 |
| Tenant context and ALS | TENANT §4.1, §4.2 | TC-TEN-010 … TC-TEN-013, TC-TEN-030 |
| Prisma extension and registry | TENANT §4.2; BACKEND §8.1 | TC-TEN-014, TC-TEN-015, TC-TEN-019, TC-TEN-025 |
| Nested writes / composite FK | TENANT §5.2 | TC-TEN-016, TC-TEN-017, TC-TEN-027 |
| Raw SQL policy | TENANT §8.2; BACKEND §8.3 | TC-TEN-018 |
| Cross-tenant error semantics | TENANT §6, §7 | TC-TEN-020 … TC-TEN-024, TC-TEN-029 |
| Audit fields and attribution | DATABASE §4.4; BACKEND §8.10 | TC-AUD-001, TC-AUD-002 |
| Audit immutability | DATABASE §9 | TC-AUD-003, TC-AUD-013 |
| Audit redaction | SECURITY §7 … §9; D-017, D-023 | TC-AUD-004, TC-AUD-005, TC-AUD-006, TC-AUD-011 |
| Audit retention | DATABASE §9; D-023 (legal pending) | TC-AUD-007, TC-AUD-012 |
| Audit tenant/read control | PERMISSION-MATRIX; DATABASE §4.4 | TC-AUD-008 |
| Audit atomicity and denials | BACKEND §5.4, §8.7 | TC-AUD-009, TC-AUD-010 |
| Work-location vs attendance-config identity | PERMISSION-MATRIX §3, §4 | TC-WL-001 … TC-WL-010 |
| Company settings | PERMISSION-MATRIX §3, §4 | TC-SET-001 … TC-SET-009 |

### 7.6 Employee SRS traceability

Re-verified 2026-12-18 against [[SRS-EMPLOYEE]] after the BA changes (**19 FR, 27 AC**): V-EMP statuses are aligned to the contract registry, `user_id` is a read projection, and the D-029 provisioning flow is added as FR-EMP-017 … FR-EMP-019 / AC-EMP-022 … AC-EMP-027. Every FR and AC maps to at least one scenario; no orphan exists. This is a mapping result, not execution evidence.

| FR | AC | Test scenarios |
|---|---|---|
| FR-EMP-001 | AC-EMP-001, 002, 019, 020 | TC-EMP-001, TC-EMP-002, TC-EMP-003, TC-EMP-004, TC-EMP-005 |
| FR-EMP-002 | AC-EMP-003 | TC-EMP-007, TC-EMP-008, TC-EMP-030 |
| FR-EMP-003 | AC-EMP-015 | TC-EMP-017, TC-EMP-018, TC-EMP-019 |
| FR-EMP-004 | AC-EMP-004, 009, 010, 011 | TC-EMP-021, TC-EMP-022, TC-EMP-023, TC-EMP-024, TC-EMP-025, TC-SYS-041 |
| FR-EMP-005 | AC-EMP-006 | TC-EMP-026 |
| FR-EMP-006 | AC-EMP-007, 008, 014 | TC-EMP-027, TC-EMP-028, TC-EMP-033, TC-EMP-038 (blocked) |
| FR-EMP-007 | AC-EMP-009 | TC-EMP-022 |
| FR-EMP-008 | AC-EMP-010, 011, 026 | TC-EMP-023, TC-EMP-024, TC-SYS-041, TC-SYS-042, TC-SYS-043 |
| FR-EMP-009 | AC-EMP-012 | TC-EMP-014, TC-EMP-015, TC-EMP-039, TC-SYS-036 |
| FR-EMP-010 | AC-EMP-013 | TC-EMP-011, TC-EMP-012 |
| FR-EMP-011 | AC-EMP-005 | TC-EMP-013 |
| FR-EMP-012 | AC-EMP-002, 014, 019, 021 | TC-EMP-005, TC-EMP-006, TC-EMP-010, TC-EMP-028, TC-EMP-030, TC-EMP-031 |
| FR-EMP-013 | AC-EMP-004, 017 | TC-EMP-016, TC-EMP-017, TC-EMP-025, TC-SYS-021, TC-SYS-022 |
| FR-EMP-014 | AC-EMP-016 | TC-EMP-032 |
| FR-EMP-015 | AC-EMP-008 | TC-EMP-033 |
| FR-EMP-016 | AC-EMP-009, 010, 011 | TC-EMP-022, TC-EMP-023, TC-EMP-024, TC-EMP-032 |
| FR-EMP-017 | AC-EMP-022, 024 | TC-SYS-036, TC-SYS-039, TC-WEB-EMP-019 |
| FR-EMP-018 | AC-EMP-023, 025 | TC-SYS-037, TC-SYS-038 |
| FR-EMP-019 | AC-EMP-022, 024 | TC-SYS-039, TC-SYS-040 |

| AC | Test scenario |
|---|---|
| AC-EMP-001 | TC-EMP-001 |
| AC-EMP-002 | TC-EMP-005 |
| AC-EMP-003 | TC-EMP-007 |
| AC-EMP-004 | TC-EMP-025, TC-SYS-022 |
| AC-EMP-005 | TC-EMP-013 |
| AC-EMP-006 | TC-EMP-026 |
| AC-EMP-007 | TC-EMP-027 |
| AC-EMP-008 | TC-EMP-033, TC-SYS-031 |
| AC-EMP-009 | TC-EMP-022 |
| AC-EMP-010 | TC-EMP-023, TC-SYS-041 |
| AC-EMP-011 | TC-EMP-024, TC-SYS-043 |
| AC-EMP-012 | TC-EMP-014, TC-EMP-039, TC-SYS-036 |
| AC-EMP-013 | TC-EMP-011, TC-EMP-012 |
| AC-EMP-014 | TC-EMP-006, TC-EMP-028 |
| AC-EMP-015 | TC-EMP-018, TC-EMP-019, TC-EMP-020 |
| AC-EMP-016 | TC-EMP-032 |
| AC-EMP-017 | TC-EMP-017 |
| AC-EMP-018 | TC-EMP-034, TC-SYS-032 |
| AC-EMP-019 | TC-EMP-003 |
| AC-EMP-020 | TC-EMP-002 |
| AC-EMP-021 | TC-EMP-009, TC-EMP-030 |
| AC-EMP-022 | TC-SYS-036, TC-WEB-EMP-019 |
| AC-EMP-023 | TC-SYS-037 |
| AC-EMP-024 | TC-SYS-039 |
| AC-EMP-025 | TC-SYS-038 |
| AC-EMP-026 | TC-SYS-042, TC-WEB-EMP-018 |
| AC-EMP-027 | TC-SYS-048 |

### 7.7 Slice 1 SYS acceptance traceability

Maps the SYS acceptance criteria used by [[SLICE-001-SYS-EMP-WEB]] to scenarios. Where the Slice 1 view points at an existing detailed case, both IDs are listed.

| Acceptance criterion | Test scenario(s) |
|---|---|
| AC-SYS-AUTH-01 | TC-SYS-005 |
| AC-SYS-AUTH-02 | TC-SYS-006 |
| AC-SYS-AUTH-03 | TC-SYS-007 |
| AC-SYS-AUTH-04 | TC-SYS-008 |
| AC-SYS-AUTH-05 | TC-SYS-009 |
| AC-SYS-AUTH-06 | TC-AUTH-027 |
| AC-SYS-AUTH-07 | TC-SYS-019 |
| AC-SYS-AUTH-08 | TC-SYS-018 |
| AC-SYS-AUTH-09 | TC-SYS-015 |
| AC-SYS-AUTH-10 | TC-SYS-017 |
| AC-SYS-AUTH-11 | TC-SYS-016 |
| AC-SYS-AUTH-12 | TC-SYS-020 |
| AC-SYS-AUTH-13 | TC-SYS-011, TC-AUTH-014, TC-AUTH-040 |
| AC-SYS-AUTH-14 | TC-AUTH-007 |
| AC-SYS-AUTH-15 | TC-AUTH-016, TC-SYS-006 |
| AC-SYS-AUTH-16 | TC-AUTH-047 |
| AC-SYS-AUTH-17 | TC-AUTH-022, TC-AUTH-048, TC-AUTH-049, TC-AUTH-053 |
| AC-SYS-AUTH-18 | TC-AUTH-050, TC-AUTH-051, TC-AUTH-052 |
| AC-SYS-TEN-01 | TC-SYS-022 |
| AC-SYS-TEN-02 | TC-SYS-021 |
| AC-SYS-TEN-03 | TC-SYS-027 |
| AC-SYS-TEN-04 | TC-SYS-026 |
| AC-SYS-TEN-05 | TC-SYS-023 |
| AC-SYS-TEN-06 | TC-SYS-024 |
| AC-SYS-TEN-07 | TC-SYS-025 |
| AC-SYS-TEN-08 | TC-TEN-024 |
| AC-SYS-TEN-09 | TC-SYS-035 |
| AC-SYS-AUD-01 | TC-SYS-034, TC-AUD-001 |
| AC-SYS-AUD-02 | TC-AUD-009 |
| AC-SYS-AUD-03 | TC-AUD-003, TC-AUD-013 |
| AC-SYS-AUD-04 | TC-SYS-034, TC-AUD-004 |
| AC-SYS-AUD-05 | TC-AUD-007, TC-AUD-012 |
| AC-SYS-AUD-06 | TC-SYS-034, TC-AUD-002 |
| AC-SYS-AUD-07 | TC-AUD-002 |

### 7.8 Founder decision traceability (D-029 … D-033)

| Decision | Requirement | Test scenario(s) |
|---|---|---|
| D-029 | `user:provision`; HR Admin provisions an Employee account only; Company Admin keeps `user:manage`; tenant-scoped and audited | TC-SYS-036, TC-SYS-037, TC-SYS-038, TC-SYS-039, TC-SYS-040, TC-EMP-039, TC-WEB-EMP-019 |
| D-030 | Complex lifecycle/rehire deferred; basic create/profile only | TC-EMP-038 (blocked), TC-EMP-028 (terminal deactivation only) |
| D-031 and D-058 | Manager self-list and direct-report detail | TC-SYS-041, TC-SYS-042, TC-SYS-043, TC-WEB-EMP-018 |
| D-032 | ADR-004 SYS defaults are the approved MVP baseline, still configurable | TC-SYS-001 … TC-SYS-035 and §5.9–§5.13 |
| D-033 | No raw IP persisted; `sessions.ip_hash` and audit `ip_hash` share one keyed HMAC-SHA-256 representation | TC-SYS-044, TC-SYS-045, TC-SYS-046, TC-SYS-047 |
| D-034 | Self password change revokes other session families, keeps the current one; audit without secrets | TC-AUTH-050, TC-AUTH-051, TC-AUTH-052, TC-AUTH-053 |

D-029, D-030, and D-031 are reflected in [[SRS-EMPLOYEE]] (D-029 also in [[PERMISSION-MATRIX]], [[API-CONTRACT]], and `openapi.yaml`); D-032 and D-033 are reflected in [[ADR-004-sys-security-parameters]] and the architecture/security/database documents; D-034 is recorded in [[DECISION-REGISTER]] and covered by the authentication scenarios (§5.9), not by the SRS-EMPLOYEE, PERMISSION-MATRIX, or provisioning API contract. Remaining gaps are tracked in §8.

### 7.9 EMP API acceptance traceability (AC-EMP-API-001 … 018)

Maps the canonical EMP contract in [[API-CONTRACT]] §13. Every criterion has at least one scenario; no orphan exists.

| API AC | Test scenario(s) |
|---|---|
| AC-EMP-API-001 | TC-EMP-001, TC-EMP-016 |
| AC-EMP-API-002 | TC-EMP-007, TC-EMP-008 |
| AC-EMP-API-003 | TC-EMP-009 |
| AC-EMP-API-004 | TC-EMP-002, TC-EMP-003 |
| AC-EMP-API-005 | TC-EMP-005, TC-EMP-010, TC-EMP-013 |
| AC-EMP-API-006 | TC-EMP-018, TC-EMP-019 |
| AC-EMP-API-007 | TC-EMP-025 |
| AC-EMP-API-008 | TC-EMP-027, TC-EMP-028 |
| AC-EMP-API-009 | TC-EMP-011, TC-EMP-012 |
| AC-EMP-API-010 | TC-EMP-033 |
| AC-EMP-API-011 | TC-EMP-035, TC-EMP-036 |
| AC-EMP-API-012 | TC-EMP-017, TC-EMP-021, TC-EMP-022, TC-EMP-023, TC-EMP-024 |
| AC-EMP-API-013 | TC-EMP-010, TC-EMP-029 |
| AC-EMP-API-014 | TC-EMP-029 |
| AC-EMP-API-015 | TC-SYS-036 |
| AC-EMP-API-016 | TC-SYS-037, TC-SYS-048 |
| AC-EMP-API-017 | TC-SYS-039, TC-SYS-049 |
| AC-EMP-API-018 | TC-SYS-044, TC-SYS-045 |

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
| SYS parameter baseline (TTLs, grace, `kid`, cookie/CSRF, rate limits, lockout) | Approved baseline | [[ADR-004-sys-security-parameters]] values are approved as the MVP implementation baseline (D-032) and remain configurable; tests assert configured values, not literals |
| Signing-key rotation | Testable with config | Active + previous key accepted, 90-day rotation (AUTH-P-04); an older `kid` must be rejected |
| Audit-log retention legal sufficiency | Untestable now | Production retention still requires legal/regulatory verification (D-026, D-032); the demo value is approved |
| Audit-log retention value | Approved demo value | 365 days is approved for the MVP demo (D-026, D-032), not a claim of universal compliance |
| Argon2id cost | Testable with benchmark | `AUTH-P-05` is the approved baseline; D-032 requires a benchmark before production release and a pass needs recorded evidence |
| Work-location read permission | Conflict | ADR-004 says `work_location:manage` or `attendance_config:manage`; API §3 says `employee:manage` or `attendance_config:manage` (TC-WL-005) |
| Audit actor for system actions | Resolved by confirmation (superseded) | ADR-004 `AUD-P-02`, DATABASE §4.4, and BACKEND §8.10 all specify `actor_type=SYSTEM` with `actor_user_id` null and a descriptive action, never a synthetic UUID; the earlier "explicit system actor vs null" conflict wording is superseded (TC-AUD-002) |
| Employee status transition matrix | Blocked | D-030 defers complex transitions/rehire; OQ-EMP-04 remains in the issue register; only terminal deactivation is asserted (TC-EMP-027, TC-EMP-028, TC-EMP-038) |
| Employee update concurrency | Blocked | OQ-EMP-07: no ETag/`updated_at` precondition (TC-EMP-037) |
| Manager direct-report list | Out of Slice 1 | D-058 permits only self-list through `GET /employees` (TC-SYS-042, TC-WEB-EMP-018). |
| Employee + account provisioning authority | Resolved | D-029; `user:provision` and `POST /employees/{id}/account` are published in [[PERMISSION-MATRIX]], [[API-CONTRACT]], and `openapi.yaml`. OQ-EMP-05 remains only for a possible single-call create+provision flow (TC-SYS-036 … TC-SYS-040, TC-WEB-EMP-019) |
| Personal-field visibility under `employee:manage` | Open | PERMISSION-MATRIX §9: field-level restriction for birth date/address/contact is undecided (TC-EMP-021, TC-EMP-022) |
| EMP error status conflicts | Conflict | Cross-tenant reference in the body: SRS/API say `422 EMP_INVALID_REFERENCE`, BACKEND §5.6.4 says `404`; path ids remain `404`. Manager self/cycle (`422`), malformed cursor (`400`), and out-of-range limit (`422`) are now aligned (TC-EMP-013) |
| `status` requiredness at create | Partial | SRS §10 makes it optional with default `ACTIVE`; API-CONTRACT §14 flags the SRS as marking it required (TC-EMP-002) |
| Emergency contacts | Partial | Field validation and business behavior are TODO (OQ-EMP-06); only route existence and authorization are testable |
| Web inactive-account message | Partial | UI copy is unspecified; assert non-disclosure, not exact text (TC-WEB-EMP-004) |
| Password-change session scope | Resolved | D-034: other families revoked, current family preserved; `AUTH_SESSION_REVOKED` for revoked families and the absolute cap (TC-AUTH-050 … TC-AUTH-053) |
| `sessions.ip_hash` vs audit `ip_hash` | Resolved in contract | D-033 implemented: [[DATABASE-DESIGN]] uses `sessions.ip_hash` (no `ip_address`) and `audit_logs.ip_hash`, both keyed HMAC-SHA-256; the secret is deployment-held (TC-SYS-045) |
| IP-hash specification | Specified | Keyed HMAC-SHA-256 with a server-held secret; same representation in sessions and audit; secret rotation makes older hashes non-correlatable by design (TC-SYS-044 … TC-SYS-047) |
| `user:provision` contract | Resolved | D-029; `user:provision` and `POST /employees/{id}/account` are published in [[PERMISSION-MATRIX]], [[API-CONTRACT]], `openapi.yaml`, and [[SRS-EMPLOYEE]] (TC-SYS-036 … TC-SYS-040) |
| Production security review and Argon2id benchmark | Untestable now | Required before production release by D-032; outside the automated suite |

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

Every run records command, environment, commit, date, expected/actual result, and output. Classify each case as PASS, FAIL, BLOCKED, NOT RUN or NOT APPLICABLE with justification. Report suite counts separately from scenario IDs mapped to observed evidence.

**Current phase:** Independent QA and MVP Stabilization. [[TASK-QA-001]] records regression on the merged baseline. Keep the completed [[TASK-UAT-001]] database separate from disposable regression data.

## 12. Residual gaps and risks

1. The catalogue is the design inventory. Map observed evidence before reporting scenario-level results.
2. Physical-device evidence for the local GPS acceptance flow is recorded in [[TASK-UAT-001]]. Hosted testing retains the TLS requirement from D-011.
3. Five scenarios are blocked on open questions (OQ-ATT-03/04/05/07, OQ-LEV-02); OQ-LEV-05/06/07/08 affect assertions and data setup.
4. 90-day retention is a demo configuration, not a compliance claim; legal verification is pending (D-023).
5. Performance and availability have no targets, so they cannot be tested yet.
6. Exact rate-limit thresholds, token TTLs, cookie/CSRF details, and lockout policy are recorded in [[ADR-004-sys-security-parameters]] and approved as the MVP baseline (D-032); they remain configurable, and some index documents ([[API-CONTRACT]] §13, [[HRIS-MVP-demo]] Annex A.5) may still describe them as open until reconciled. See item 10.
7. Employee-management and organization field sets are provisional, which limits TC-WEB-001/002 precision; [[SRS-EMPLOYEE]] now exists but several fields remain open (OQ-EMP-01/06/09/11).
8. AC-ATT-008 is a client UX assertion; unit tests cannot prove it, so it needs widget and physical-device evidence.
9. Dashboard metric definitions are only at MVP-summary level; TC-WEB-005 may need refinement when counts are specified.
10. The SYS parameter baseline (token TTLs, rotation grace, HS256/`kid`, cookie/CSRF, rate limits, lockout, audit retention) is approved as the MVP implementation baseline in [[ADR-004-sys-security-parameters]] (D-032) and stays configurable. `AUD-P-04` retention is approved for the demo (D-026) but production legal verification is still pending. Tests may drift if the values change.
11. SYS negative scenarios require observed behavior of the merged backend or client in the appropriate environment.
12. Concurrency scenarios need real PostgreSQL row locks and a controllable clock; they cannot be validated on SQLite or with mocked time only.
13. Map the Slice 1 scenario IDs (TC-SYS, TC-EMP, TC-WEB-EMP) to observable test assertions in the merged implementation.
14. SRS-EMPLOYEE traceability is complete (19 FR, 27 AC), but some EMP assertions remain blocked: lifecycle transitions/rehire per D-030, update concurrency OQ-EMP-07, and the cross-tenant reference status conflict. See §8.
15. Web EMP E2E (TC-WEB-EMP) requires the running Next.js app and API on isolated PostgreSQL with authorized synthetic fixtures.
16. IP privacy (D-033) is implemented in the contract: sessions and audit both store keyed HMAC-SHA-256 `ip_hash`, with no raw IP column. The deployment secret and rotation policy are operational responsibilities; tests assert non-reversibility and correlation behavior only.
17. OQ-EMP-05 remains partially open only for whether employee creation and account provisioning can happen in one call; `user:provision` itself is published as `POST /employees/{id}/account`.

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
- `docs/03-architecture/openapi.yaml` (machine-readable contract)
- [[BACKEND-ARCHITECTURE]]
- [[FRONTEND-ARCHITECTURE]]
- [[MOBILE-ARCHITECTURE]]
- [[ADR-001-authentication-and-session]]
- [[ADR-002-tenant-isolation]]
- [[ADR-003-api-contract-conventions]]
- [[ADR-004-sys-security-parameters]]
- [[DECISION-REGISTER]]
- [[DECISION-CLOSURE-PLAN]]
- [[DOCUMENTATION-STANDARDS]]
- [[TEMPLATE-TEST-CASE]]
- [[TEMPLATE-TEST-REPORT]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-23 | Aligned six existing authentication cases with the D-049 mandatory company code and D-050 transport contract. Reconciled post-merge reporting status and linked regression and UAT evidence. | Orchestrator |
| 2026-12-15 | Initial test strategy. | QA |
| 2026-12-17 | Aligned with decisions D-006 … D-016; added tenant, role, GPS, leave-concurrency, contract, and mobile sections. | SA |
| 2026-12-17 | QA revision: added the MVP scenario catalogue (AUTH/TEN/ATT/LEV/ROLE/WEB/MOB), mapped every FR/AC/BRULE of both SRS documents, reported zero orphans, recorded blocked/untestable items, and stated that no test has been executed. | QA |
| 2026-12-18 | Extended for the SYS contract baseline: added TC-AUTH-020 … TC-AUTH-046, TC-TEN-010 … TC-TEN-030, TC-AUD-001 … TC-AUD-013, TC-WL-001 … TC-WL-010, TC-SET-001 … TC-SET-009, and the concurrency/idempotency cases (TC-AUTH-024/025/026, TC-LEV-034/035/036); re-verified SRS traceability (no orphans); added SYS traceability §7.5; aligned parameter references to [[ADR-004-sys-security-parameters]]; recorded that no test has been executed. | QA |
| 2026-12-18 | Slice 1 (SYS + EMP identity on web): added TC-SYS-001 … TC-SYS-035, TC-EMP-001 … TC-EMP-037, and TC-WEB-EMP-001 … TC-WEB-EMP-017; added SRS-EMPLOYEE traceability §7.6 and Slice 1 SYS acceptance traceability §7.7; reported zero SRS-EMPLOYEE orphans; recorded EMP contract conflicts and blocked cases in §8; re-confirmed 278 unique test IDs (189 before this revision). No test has been executed. | QA |
| 2026-12-18 | Founder decisions D-029 … D-033: added TC-SYS-036 … TC-SYS-047 (`user:provision`, Manager detail-only, IP privacy), TC-EMP-038 (lifecycle blocked per D-030), TC-EMP-039 (`user_id` not accepted), and TC-WEB-EMP-018/019; added decision traceability §7.8; re-verified SRS-EMPLOYEE after the BA changes (16 FR, 21 AC, zero orphans); aligned SYS-default references to D-032; re-confirmed 294 unique test IDs. No test has been executed. | QA |
| 2026-12-18 | Reconciliation with the finished SA/BA revisions (no scenario ID or count change): SRS-EMPLOYEE re-verified at **19 FR / 26 AC** with zero orphans (added FR-EMP-017..019 and AC-EMP-022..026 mappings); D-033 marked implemented (`sessions.ip_hash`, keyed HMAC-SHA-256, no raw IP); `user:provision` and `POST /employees/{id}/account` marked published, removing the contract-pending notes; lifecycle/rehire (D-030) and Manager list (D-031) remain blocked/deferred; 294 unique test IDs re-confirmed. No test has been executed. | QA |
| 2026-12-18 | TASK-SYS-001 contract reconciliation (no scenario ID or count change): password-policy failures recorded as `400 AUTH_PASSWORD_POLICY`, with `422 VALIDATION_FAILED` restricted to non-policy request validation (missing/unknown field, wrong type, confirmation mismatch); refresh/session cases use `sid` = `sessions.family_id`, stable across rotation, and reuse outside grace revokes the family; verified AC-SYS-AUTH-01 … AC-SYS-AUTH-13 each have at least one test ID; 294 unique test IDs unchanged. No test has been executed. | QA |
| 2026-12-18 | Closed the AC-SYS-AUTH traceability gaps: added TC-AUTH-047 (confirmation mismatch → `422 VALIDATION_FAILED`), TC-AUTH-048 (`absolute_expires_at` immutable across rotation), and TC-AUTH-049 (grace bounded by `rotated_at`); mapped AC-SYS-AUTH-14 … AC-SYS-AUTH-17 in §7.7 (14 → TC-AUTH-007; 15 → TC-AUTH-016/TC-SYS-006; 16 → TC-AUTH-047; 17 → TC-AUTH-022/048/049); documented the session timestamps in §5.9. 297 unique test IDs, zero orphans. No test has been executed. | QA |
| 2026-12-18 | D-034 and error-code residual: added TC-AUTH-050 (self password change revokes other families, current family usable), TC-AUTH-051 (revoked family refresh → `401 AUTH_SESSION_REVOKED`), TC-AUTH-052 (audit records change and revocation count/reason without secrets), and TC-AUTH-053 (absolute expiry uses `AUTH_SESSION_REVOKED`, not `AUTH_SESSION_EXPIRED`); mapped AC-SYS-AUTH-18 in §7.7 and added D-034 to §7.8; updated TC-AUTH-042 and the §8 password-change row. 301 unique test IDs, AC-SYS-AUTH-01 … 18 with zero orphans. No test has been executed. | QA |
| 2026-12-18 | Final governance cleanup: removed the stale "Blocked" row for self-service password-change session scope (D-034 resolves it; no contradictory statement remains in the file); moved TC-AUTH-053 to AC-SYS-AUTH-17 (absolute expiry) so AC-SYS-AUTH-18 covers D-034 family revocation only; strengthened AC-SYS-AUTH-13 coverage with TC-AUTH-014 and TC-AUTH-040 asserting Argon2id `m=19456, t=2, p=1`; recounted with a hyphenated-domain regex: 301 definition rows, 301 unique definitions, zero duplicates. No test has been executed. | QA |
| 2026-12-18 | Final traceability cleanup: added TC-SYS-048 (Company Admin with `user:manage` but without `user:provision` → `403`) for AC-EMP-027 and TC-SYS-049 (already-linked account / duplicate login email → `409`); updated SRS-EMPLOYEE to **19 FR / 27 AC**; added EMP API traceability §7.9 for AC-EMP-API-001 … 018 and corrected the §5.15 reference; fixed the §5.14 slice intro to AC-SYS-AUTH-01 … 18 and AC-SLICE-01 … 09; narrowed the D-029 … D-034 propagation claim; aligned TC-AUTH-019/TC-AUTH-042 with D-034 (no fresh login). 303 unique scenario definitions, zero duplicates. No test has been executed. | QA |
| 2026-12-29 | Updated AUTH-P-10 and Manager self-list assertions under D-057 and D-058, with the same scenario IDs. | QA |
