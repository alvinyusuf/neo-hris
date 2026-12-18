---
id: QA-STRATEGY-001
type: test-strategy
status: proposed
owner: QA
created: 2026-12-15
updated: 2026-12-18
tags: [hris, qa, testing]
---

# Test Strategy

> **Status: proposed (owner QA).** This revision adds the SYS contract scenarios (authentication, tenant isolation, audit, work-location/company settings permissions) and their concurrency/idempotency cases, and re-verifies SRS traceability. **No test in this document has been executed**: no application source code exists yet. Every scenario is `not-run`. Designed scenarios are not evidence that any behavior passes.

## 1. Objective

Verify the MVP demo end-to-end and protect tenant isolation, authorization, data integrity, timezone correctness, and the attendance/leave workflows. Tests must produce reviewable evidence, not just assertions that something works.

## 2. Scope and status

- **In scope:** the seven-step demo journey ([[HRIS-MVP-demo]] §2), the attendance and leave rules in [[BRD-ATTENDANCE]], [[BRD-LEAVE]], [[SRS-ATTENDANCE]], [[SRS-LEAVE]], the permission model in [[PERMISSION-MATRIX]], the SYS contract (authentication/session, tenant isolation, audit, configuration permissions), and the security decisions D-005, D-006, D-007, D-008, D-009, D-014, D-015, D-017 … D-024 ([[DECISION-REGISTER]]).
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

- Test case: `TC-<DOMAIN>-NNN` ([[DOCUMENTATION-STANDARDS]] §4). Domains: `AUTH`, `TEN`, `AUD`, `WL`, `SET`, `ATT`, `LEV`, `ROLE`, `WEB`, `MOB`.
- Traceability targets: `FR-*`, `AC-*`, `BRULE-*`, `NT-*`, `NT-TEN-*`, `D-*`, and the SYS architecture sections (`AUTH`, `TENANT`, `SECURITY`, `DATABASE`, `BACKEND`, `PERMISSION-MATRIX`).
- The SYS scenarios in §5.9–§5.13 are designed against the SYS contract recorded in [[ADR-004-sys-security-parameters]] (`AUTH-P-01` … `AUTH-P-12`, `TEN-P-01` … `TEN-P-05`, `AUD-P-01` … `AUD-P-04`). ADR-004 values are **configurable technical defaults, not founder approvals**; `AUD-P-04` (365-day retention) explicitly needs founder approval and legal verification. Tests assert the configured value, never a hardcoded literal.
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

### 5.9 Authentication SYS contract (`TC-AUTH-020`+)

Baseline: access token 15 minutes; refresh 7 days sliding; absolute session 30 days; rotation with hashed refresh and reuse detection; 30-second concurrent-refresh grace; HS256 with `kid` rotation; cookie `HttpOnly`/`Secure`/`SameSite=Lax`/`Path=/auth`; CSRF origin + double-submit; rate limit 5/15 min per account and 20/15 min per IP with a 15-minute lockout; inactive account `403` only after valid credentials; admin reset `204` with no secret, all sessions revoked, forced change; Argon2id.

| ID | Scenario | Layer | Expected outcome | Traces to |
|---|---|---|---|---|
| TC-AUTH-020 | Access-token validity window (15 min) | Integration | Accepted before 15 min; `401 AUTH_TOKEN_EXPIRED` after expiry plus the configured leeway; no silent extension | AUTH §4.1/§4.2/§7; D-008 |
| TC-AUTH-021 | Refresh sliding lifetime (7 days) | Integration | Each successful refresh moves refresh expiry to now + 7 days; a token idle for more than 7 days is rejected with `AUTH_UNAUTHENTICATED` | AUTH §4.4; D-008 |
| TC-AUTH-022 | Absolute session lifetime (30 days) | Integration | Continuous refreshes cannot extend a session past 30 days from login; at the cap the session is rejected (`AUTH_SESSION_REVOKED`) and re-login is required | AUTH §4.1/§4.5; D-008 |
| TC-AUTH-023 | Refresh token is stored hashed only | Integration (DB) | `sessions.refresh_token_hash` holds a SHA-256 hash; lookup is constant-time; the raw token appears neither in the database nor in logs | AUTH §5 (AUTH-P-06); DATABASE §4.3; D-008 |
| TC-AUTH-024 | Simultaneous refresh inside the 30-second grace | Integration (concurrency) | Both requests for the same token inside grace succeed without revoking the family; exactly one successor row exists; the retry receives the existing successor token (client single-flight is the normal path) | AUTH §4.4/§7 (AUTH-P-10); D-008 |
| TC-AUTH-025 | Simultaneous refresh outside the grace | Integration (concurrency) | The later presentation of the already-rotated token is treated as reuse: `401 AUTH_TOKEN_REUSED`; family and session revoked | AUTH §4.4; D-008 |
| TC-AUTH-026 | Refresh replay after a normal rotation | Integration | Replaying any rotated token after grace revokes the whole family; the newest token stops working; `token.reuse_detected` is audited | AUTH §4.4; D-008 |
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
| TC-AUTH-040 | Stored credential is an Argon2id hash | Integration (DB) | Only an Argon2id hash is stored for passwords and temporary passwords; no plaintext anywhere | D-008/D-022 |
| TC-AUTH-041 | Reset authorization and tenant scope | Security negative | Company Admin with `user:manage` resets a user in its tenant; a target in another tenant yields `404`; HR Admin or Manager without `user:manage` gets `403 AUTH_FORBIDDEN` | PERMISSION-MATRIX; D-015/D-017 |
| TC-AUTH-042 | Forced change completes and clears the flag | Integration | After `change-password`, `must_change_password` is false and a normal login is possible; revocation of other sessions is asserted only after AUTH §4.5 decides its scope (see §8) | D-014/D-022; AUTH §4.6 |
| TC-AUTH-043 | Logout clears the cookie and revokes the session | Integration | `204`; `Set-Cookie` expires the refresh cookie; the old refresh token is rejected | AUTH §4.5 |
| TC-AUTH-044 | Access token `tid`/`sub` mismatch with the session | Security negative | Session revoked, `principal_mismatch` audited, `401` | AUTH §4.2/§7; TENANT NT-TEN-09 |
| TC-AUTH-045 | Web refresh without a cookie | Security negative | `401`; the server does not fall back to a body or header refresh token on web | AUTH §7 |
| TC-AUTH-046 | Mobile refresh through the body | Integration | The refresh token from the JSON body works; no cookie is set; the client stores it in platform secure storage | AUTH §6/§8.2; MOBILE-ARCHITECTURE |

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
| TC-AUD-002 | Principal attribution | Integration | `actor_user_id` is the authenticated principal; a client-supplied actor is ignored; system actions use the explicit system actor per AUD-P-02 (DATABASE §4.4 currently says null; reconcile before asserting) | ADR-004 AUD-P-02; DATABASE §4.4; BACKEND §8.7 |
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

Re-verified 2026-12-18 against the current SRS revisions. The FR/AC counts are unchanged by this revision; only the concurrency mappings were added.

| Source | Items | Orphans |
|---|---|---|
| SRS-ATTENDANCE | 14 FR, 15 AC | None |
| SRS-LEAVE | 16 FR, 19 AC | None |
| BRD-ATTENDANCE | 12 BRULE | None |
| BRD-LEAVE | 16 BRULE | None |
| AUTHENTICATION-ARCHITECTURE | SYS auth contract | None (TC-AUTH-020 … TC-AUTH-046) |
| TENANT-ISOLATION-ARCHITECTURE | SYS tenant contract | None (TC-TEN-010 … TC-TEN-030) |
| SECURITY-DESIGN / DATABASE-DESIGN audit | Audit contract | None (TC-AUD-001 … TC-AUD-013) |
| PERMISSION-MATRIX | Work-location, settings, reset permissions | None (TC-WL-001 … TC-WL-010, TC-SET-001 … TC-SET-009) |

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
| Audit fields and attribution | DATABASE §4.4; BACKEND §8.7 | TC-AUD-001, TC-AUD-002 |
| Audit immutability | DATABASE §9 | TC-AUD-003, TC-AUD-013 |
| Audit redaction | SECURITY §7 … §9; D-017, D-023 | TC-AUD-004, TC-AUD-005, TC-AUD-006, TC-AUD-011 |
| Audit retention | DATABASE §9; D-023 (legal pending) | TC-AUD-007, TC-AUD-012 |
| Audit tenant/read control | PERMISSION-MATRIX; DATABASE §4.4 | TC-AUD-008 |
| Audit atomicity and denials | BACKEND §5.4, §8.7 | TC-AUD-009, TC-AUD-010 |
| Work-location vs attendance-config identity | PERMISSION-MATRIX §3, §4 | TC-WL-001 … TC-WL-010 |
| Company settings | PERMISSION-MATRIX §3, §4 | TC-SET-001 … TC-SET-009 |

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
| SYS parameter baseline (TTLs, grace, `kid`, cookie/CSRF, rate limits, lockout) | Configurable default | Recorded in [[ADR-004-sys-security-parameters]] as **proposed technical defaults, not founder approvals**; tests assert configured values |
| Signing-key rotation | Testable with config | Active + previous key accepted, 90-day rotation (AUTH-P-04); an older `kid` must be rejected |
| Session scope of a self-service password change | Blocked | AUTH §4.5 leaves "all sessions except current" open; ADR-004 does not resolve it |
| Audit-log retention legal sufficiency | Untestable now | `AUD-P-04` needs founder approval and legal verification (D-023) |
| Audit-log retention value | Needs approval | 365 days is an adopted demo default (`AUD-P-04`), not an approved or compliant value |
| Argon2id cost | Testable with benchmark | `AUTH-P-05` is a baseline to tune upward on target hardware; a pass requires recorded benchmark evidence |
| Work-location read permission | Conflict | ADR-004 says `work_location:manage` or `attendance_config:manage`; API §3 says `employee:manage` or `attendance_config:manage` (TC-WL-005) |
| Audit actor for system actions | Conflict | ADR-004 `AUD-P-02` says an explicit system actor; DATABASE §4.4 says `actor_user_id` is null for system actions (TC-AUD-002) |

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
6. Exact rate-limit thresholds, token TTLs, cookie/CSRF details, and lockout policy are recorded in [[ADR-004-sys-security-parameters]] as configurable defaults; some index documents ([[API-CONTRACT]] §13, [[HRIS-MVP-demo]] Annex A.5) may still describe them as open until reconciled. See item 10.
7. Employee-management and organization field sets are provisional (no employee SRS), which limits TC-WEB-001/002 precision.
8. AC-ATT-008 is a client UX assertion; unit tests cannot prove it, so it needs widget and physical-device evidence.
9. Dashboard metric definitions are only at MVP-summary level; TC-WEB-005 may need refinement when counts are specified.
10. The SYS parameter baseline (token TTLs, rotation grace, HS256/`kid`, cookie/CSRF, rate limits, lockout, audit retention) is recorded in [[ADR-004-sys-security-parameters]] as **proposed configurable defaults**, not founder approvals. `AUD-P-04` retention needs approval and legal verification. Tests may drift if the values change.
11. No SYS implementation, harness, or environment exists, so all new SYS scenarios are `not-run`; a designed negative test is not proof that the system rejects the request.
12. Concurrency scenarios need real PostgreSQL row locks and a controllable clock; they cannot be validated on SQLite or with mocked time only.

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
| 2026-12-15 | Initial test strategy. | QA |
| 2026-12-17 | Aligned with decisions D-006 … D-016; added tenant, role, GPS, leave-concurrency, contract, and mobile sections. | SA |
| 2026-12-17 | QA revision: added the MVP scenario catalogue (AUTH/TEN/ATT/LEV/ROLE/WEB/MOB), mapped every FR/AC/BRULE of both SRS documents, reported zero orphans, recorded blocked/untestable items, and stated that no test has been executed. | QA |
| 2026-12-18 | Extended for the SYS contract baseline: added TC-AUTH-020 … TC-AUTH-046, TC-TEN-010 … TC-TEN-030, TC-AUD-001 … TC-AUD-013, TC-WL-001 … TC-WL-010, TC-SET-001 … TC-SET-009, and the concurrency/idempotency cases (TC-AUTH-024/025/026, TC-LEV-034/035/036); re-verified SRS traceability (no orphans); added SYS traceability §7.5; aligned parameter references to [[ADR-004-sys-security-parameters]]; recorded that no test has been executed. | QA |
