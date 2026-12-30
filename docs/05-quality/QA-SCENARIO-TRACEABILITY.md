---
id: QA-SCENARIO-TRACEABILITY
type: test-report
status: draft
owner: QA
created: 2026-12-28
updated: 2026-12-30
tags: [hris, qa, report, traceability]
---

# QA scenario traceability

## Scope tested

One row per unique scenario defined in [[TEST-STRATEGY]] §5. The scenario catalogue remains the source for original wording and requirement IDs. The final column explicitly identifies a reported test, unexecuted criterion, blockage, or scope exclusion. A green suite establishes execution of its assertions only. A scenario marked NOT RUN can include evidence for part of its expected outcome.

## Environment

- Baseline qa/mvp-stabilization at e6fdfc0. [GitHub Actions run 52211201323](https://github.com/alvinyusuf/neo-hris/actions/runs/52211201323) passed Node, backend integration (97 tests across 13 suites), Flutter (28 tests), and Playwright (7 tests). Migration replay passed 13/13.
- [[TASK-UAT-001]] is separately accepted physical Android/Web evidence (13/13 steps), using its own earlier checkpoint and scenario identifiers. It is referenced explicitly where its observed assertions support a catalogue row.
- New tests added during this batch belong to the local execution record in [[TASK-QA-001]]. This baseline inventory does not claim new remote execution.

## Test summary

| Result | Catalogue scenarios |
|---|---:|
| PASS | 70 |
| FAIL | 0 |
| BLOCKED | 4 |
| NOT RUN | 227 |
| NOT APPLICABLE | 2 |
| Total | 303 |

PASS is scoped to the stated evidence. FAIL means observed behavior differs from a catalogue assertion, which can happen even when an executable test passes. BLOCKED means a known necessary policy or contract determination prevents a reliable assertion. NOT APPLICABLE identifies a deferred requirement and its authority. These counts are not automated test counts.

## Scenario-level record

### TC-AUTH

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-AUTH-001 | D-019 amended by D-049; operative reference D-049/D-050 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L248) “logs in an active tenant and stores only the refresh hash” · CI 52211201323. Successful login and persisted hash are exercised; the fixture email is shared across tenants and the case asks for single-tenant membership. |
| TC-AUTH-002 | D-019; operative reference D-049 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L212) “resolves accounts within the company_code tenant only” · CI 52211201323. Same email in two tenants; wrong tenant/password pairing denied; selected tenant/user confirmed. |
| TC-AUTH-003 | D-049; operative reference D-049 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L162) “returns 400 COMPANY_CODE_REQUIRED when company_code is missing” · CI 52211201323. Shared email without company code returns 400 COMPANY_CODE_REQUIRED. |
| TC-AUTH-004 | D-019; operative reference D-047/D-049 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L185) “returns the generic 401 for an unknown tenant” · CI 52211201323. Response shape has coverage in the adjacent unknown-email/wrong-password cases; timing equivalence was not executed here. |
| TC-AUTH-005 | D-022; operative reference D-046/D-053/D-054 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L539) “enforces the approved attempt thresholds through the durable ledger” · CI 52211201323. Durable account lockout exercised; coarse and failed-attempt IP limits are separate controls. |
| TC-AUTH-006 | D-005 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L232) “rejects a suspended tenant only after valid credentials” · CI 52211201323. Valid/invalid credential behavior for suspended tenant covered; disabled-user variant not exercised by this test. |
| TC-AUTH-007 | D-022 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L455) “rejects a wrong current password and a weak new password” · CI 52211201323. Weak replacement is rejected; compare exact configured policy and error against the catalogue separate from wrong current password. |
| TC-AUTH-008 | D-022 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-009 | D-022 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-010 | D-014, D-017 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. Same-tenant authorized reset returned 204. |
| TC-AUTH-011 | D-017 | PASS | [[TASK-QA-001#Batch 3D release candidate verification]]. Built production-mode API on local TLS. Synthetic reset returned empty 204, stored a replacement hash and wrote an attributed secret-free audit row. Nest startup and ingress status receipt were positive controls. Capture is limited to the local process and TLS ingress. |
| TC-AUTH-012 | D-008, D-017 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. Password replacement and forced flag covered; no old access/refresh session is exercised after administrator reset. |
| TC-AUTH-013 | D-014 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. Temporary password login returns must_change_password after reset. |
| TC-AUTH-014 | D-008, D-022; AUTH-P-05 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-015 | D-005, PERMISSION-MATRIX | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-016 | D-008 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L289) “rotates refresh tokens and chains the family” · CI 52211201323. Rotation, successor and family anchor are tested; stale-token behavior is covered separately and the grace window requires careful contract reconciliation. |
| TC-AUTH-017 | D-008 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L385) “revokes the family on logout” · CI 52211201323. Old refresh token rejected as AUTH_SESSION_REVOKED. |
| TC-AUTH-018 | D-005 | NOT RUN | [test](../../apps/web/e2e/mvp.spec.ts#L16) “redirects unauthenticated users to login” · CI 52211201323. Browser redirect is asserted, not the direct absent-token API error and code. |
| TC-AUTH-019 | D-022; D-034 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L478) “changes the password, preserves the current family, and revokes other families” · CI 52211201323. Current family refreshes, other family is refused, and the new password works. |

### TC-TEN

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-TEN-001 | D-009, NT-09; operative reference D-009 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L315) “rejects unauthorized updates and mass assignment” · CI 52211201323. Body tenant_id denial is tested for a PATCH; exact code/all sources/all endpoint combinations are separate assertions. |
| TC-TEN-002 | D-009, NT-09 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-003 | D-009 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L274) “enforces detail scoping: tenant-wide, self, team, cross-tenant, and non-report” · CI 52211201323. Cross-tenant employee path is 404. Evidence is for the employee endpoint. |
| TC-TEN-004 | D-009 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L235) “lists tenant-scoped employees with filters and cursor pagination” · CI 52211201323. Tenant scoping of employee list is exercised; dashboard, counts, aggregate, groupBy and remaining modules are separate. |
| TC-TEN-005 | D-009, FR-LEV-009 | PASS | [test](../../apps/api/test/leave.e2e-spec.ts#L228) “enforces manager scope, self-approval, employee ownership, and cross-tenant isolation” · CI 52211201323. Foreign-tenant direct leave request detail returns 404. |
| TC-TEN-006 | D-009 | PASS | [test](../../apps/api/test/attendance.e2e-spec.ts#L563) “projects the correct employee identity only on opted-in, authorized tenant pages” · CI 52211201323. Both lists return only in-tenant records for two populated tenants. Browser rendering evidence is separate in Playwright and TASK-UAT-001 step 9. |
| TC-TEN-007 | D-009 | PASS | [test](../../apps/api/test/tenant-integrity.e2e-spec.ts#L153) “keeps cross-tenant composite relationships rejected” · CI 52211201323. Database rejects a user whose employee FK belongs to a different tenant. |
| TC-TEN-008 | D-009 | NOT RUN | [test](../../apps/api/test/tenant-context.e2e-spec.ts#L161) “does not claim isolation for raw SQL” · CI 52211201323. Raw SQL is an explicit reviewed exception to extension interception. Owner-supplied tenant predicate requires independent integration and static review; blanket rejection assumption is inaccurate. |
| TC-TEN-009 | D-009 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |

### TC-ATT

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-ATT-001 | FR-ATT-001/003, BRULE-ATT-003 | NOT RUN | [test](../../apps/api/test/attendance.e2e-spec.ts#L284) “records a clock-in with a server timestamp and daily summary” · CI 52211201323. Server event and projection are asserted; separate historical physical/UAT notes cover one GPS event and HR display. |
| TC-ATT-002 | FR-ATT-003 | PASS | [test](../../apps/api/test/attendance.e2e-spec.ts#L308) “rejects out-of-radius and low-accuracy events without writing” · CI 52211201323. Both error codes asserted with no additional stored event. |
| TC-ATT-003 | FR-ATT-004, BRULE-ATT-004 | PASS | [test](../../apps/api/test/attendance.e2e-spec.ts#L308) “rejects out-of-radius and low-accuracy events without writing” · CI 52211201323. Both error codes asserted with no additional stored event. |
| TC-ATT-004 | FR-ATT-010, BRULE-ATT-008 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ATT-005 | FR-ATT-005, BRULE-ATT-006 | PASS | [test](../../apps/api/test/attendance.e2e-spec.ts#L341) “replays an idempotent clock request without a second event” · CI 52211201323. Same event ID and replay header, one stored event. |
| TC-ATT-006 | FR-ATT-007, BRULE-ATT-010 | NOT RUN | [test](../../apps/api/test/attendance.e2e-spec.ts#L381) “records clock-out and updates the last clock-out” · CI 52211201323. Last clock-out update covered; full four-event aggregation and append-only assertions are separate. |
| TC-ATT-007 | FR-ATT-006, BRULE-ATT-005 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ATT-008 | BRULE-ATT-007 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ATT-009 | FR-ATT-013, BRULE-ATT-009 | NOT RUN | [test](../../apps/api/test/attendance.e2e-spec.ts#L548) “does not expose update or delete routes for attendance events” · CI 52211201323. No mutation route verified (404). Catalogue ATT_IMMUTABLE example requires contract alignment before asserting that code. |
| TC-ATT-010 | FR-ATT-011, BRULE-ATT-001 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ATT-011 | FR-ATT-012, BRULE-ATT-002 | NOT RUN | [test](../../apps/api/test/attendance.e2e-spec.ts#L414) “applies work-location schedule overrides and falls back to tenant defaults” · CI 52211201323. Location schedule override and tenant fallback covered; full configuration, time zone rendering and other policy dimensions remain partial. |
| TC-ATT-012 | FR-ATT-014, BRULE-ATT-012, D-023 | NOT RUN | [test](../../apps/api/test/attendance.e2e-spec.ts#L463) “purges precise location after retention while preserving the event” · CI 52211201323. Purge preserves the event; configured 90-day boundary and all retention variations are not asserted. |
| TC-ATT-013 | Open | BLOCKED | OQ-ATT-04 remains open for clock-out without clock-in policy. Classification (Batch 3C.2 §6, BA, read-only): NOT journey-exercised (SRS-ATT §7 A1 alternate flow beside demo step 2). RC: can-ship-behind-default-with-risk-note for demo RC; must-resolve pre-commercial. Unblocker: founder accept/reject decision on OQ-ATT-04 incl. repeated-event storage (BRD/SRS scope drift flagged, not reconciled). Remains BLOCKED. |
| TC-ATT-014 | FR-ATT-001 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ATT-015 | FR-ATT-001 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ATT-016 | FR-ATT-003/004/006/012 | NOT RUN | [test](../../apps/api/test/attendance.e2e-spec.ts#L414) “applies work-location schedule overrides and falls back to tenant defaults” · CI 52211201323. Location schedule override and tenant fallback covered; full configuration, time zone rendering and other policy dimensions remain partial. |
| TC-ATT-017 | D-023, SECURITY-DESIGN | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ATT-018 | Open | BLOCKED | OQ-ATT-03 exact boundary decision remains open. Classification (Batch 3C.2 §6, BA, read-only): NOT journey-exercised at exact equality (radius validation generally PASS via TC-ATT-002). RC: can-ship-behind-default-with-risk-note; negligible live-GPS risk. Internal tension: SRS-ATT §11 V-ATT-05 writes "≤" while §15/OQ-ATT-03 remains Open — not reconciled. Unblocker: founder inclusive(≤)/exclusive(<) decision. Remains BLOCKED. |
| TC-ATT-019 | FR-ATT-002 | NOT RUN | [test](../../apps/api/test/attendance.e2e-spec.ts#L381) “records clock-out and updates the last clock-out” · CI 52211201323. Last clock-out update covered; full four-event aggregation and append-only assertions are separate. |
| TC-ATT-020 | FR-ATT-008 | PASS | [test](../../apps/api/test/attendance.e2e-spec.ts#L391) “enforces tenant and employee ownership on history” · CI 52211201323. Foreign employee history scope is denied; identity projection test confirms own-only result. |
| TC-ATT-021 | FR-ATT-009 | PASS | [test](../../apps/api/test/attendance.e2e-spec.ts#L563) “projects the correct employee identity only on opted-in, authorized tenant pages” · CI 52211201323. Both lists return only in-tenant records for two populated tenants. Browser rendering evidence is separate in Playwright and TASK-UAT-001 step 9. |
| TC-ATT-022 | Open; operative reference D-055 | NOT RUN | [test](../../apps/api/test/attendance.e2e-spec.ts#L414) “applies work-location schedule overrides and falls back to tenant defaults” · CI 52211201323. Location schedule fallback is covered; IANA-zone fallback and mid-day reassignment are separate cases. D-055 closes the core timezone precedence question. |
| TC-ATT-023 | Open; operative reference D-056 | NOT RUN | [test](../../apps/api/test/attendance.e2e-spec.ts#L284) “records a clock-in with a server timestamp and daily summary” · CI 52211201323. Server timestamp/projection is asserted; hostile device timestamp case not exercised. D-056 closes OQ-ATT-07. |

### TC-LEV

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-LEV-001 | FR-LEV-001/003, BRULE-LEV-007 | PASS | [test](../../apps/api/test/leave.e2e-spec.ts#L185) “reserves balance on submit and moves pending to used on HR fallback approval” · CI 52211201323. Three days pending and nine available; duplicate approval 409 LEV_INVALID_STATE with one used-days move. |
| TC-LEV-002 | FR-LEV-003, BRULE-LEV-009 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L168) “rejects invalid ranges, weekend-only ranges, overlaps, and insufficient balance” · CI 52211201323. Insufficient balance code is asserted for a larger date range, not the exact 9-versus-10 fixture. |
| TC-LEV-003 | FR-LEV-004, BRULE-LEV-008 | PASS | [test](../../apps/api/test/leave.e2e-spec.ts#L168) “rejects invalid ranges, weekend-only ranges, overlaps, and insufficient balance” · CI 52211201323. Specific codes asserted for overlapping, reversed and weekend-only dates. |
| TC-LEV-004 | FR-LEV-005/007, BRULE-LEV-006 | NOT RUN | [test](../../apps/web/e2e/mvp.spec.ts#L100) “employee submits leave and manager approves the exact request through the web UI” · CI 52211201323. Manager approving an exact request and employee balance are shown; specific audit/ledger correlation was exercised separately in historical UAT steps 11 and 13. |
| TC-LEV-005 | FR-LEV-006/016, BRULE-LEV-015 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L263) “rejects and cancels requests with exactly-once balance release” · CI 52211201323. Lifecycle endpoints and some balance changes asserted; repeated/concurrent ledger and precisely elapsed cancellation scenarios are separate. |
| TC-LEV-006 | FR-LEV-002, BRULE-LEV-005 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L326) “excludes tenant holidays from working days without affecting other tenants” · CI 52211201323. Tenant holiday arithmetic is asserted; combined weekend-and-holiday boundary and catalogue configuration are not jointly reconciled. |
| TC-LEV-007 | FR-LEV-013 | PASS | [test](../../apps/api/test/leave.e2e-spec.ts#L228) “enforces manager scope, self-approval, employee ownership, and cross-tenant isolation” · CI 52211201323. Manager self-decision rejected with 403 LEV_SELF_APPROVAL. |
| TC-LEV-008 | FR-LEV-005 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-009 | FR-LEV-011, BRULE-LEV-016, D-024 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L263) “rejects and cancels requests with exactly-once balance release” · CI 52211201323. Lifecycle endpoints and some balance changes asserted; repeated/concurrent ledger and precisely elapsed cancellation scenarios are separate. |
| TC-LEV-010 | FR-LEV-010/016, BRULE-LEV-011 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L263) “rejects and cancels requests with exactly-once balance release” · CI 52211201323. Lifecycle endpoints and some balance changes asserted; repeated/concurrent ledger and precisely elapsed cancellation scenarios are separate. |
| TC-LEV-011 | FR-LEV-012, BRULE-LEV-013 | PASS | [test](../../apps/api/test/leave.e2e-spec.ts#L185) “reserves balance on submit and moves pending to used on HR fallback approval” · CI 52211201323. HR fallback decides an employee request without manager. |
| TC-LEV-012 | FR-LEV-014, BRULE-LEV-010; operative reference D-016 | NOT APPLICABLE | Half-day product behavior is deferred. No approved obligation to expose the catalogue’s specific half-day error in the date-only MVP contract. |
| TC-LEV-013 | FR-LEV-007 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L302) “prevents double deduction under concurrent approval” · CI 52211201323. Same request approved concurrently yields 200/409 and single used-days movement; distinct requests racing for last days and exhaustive ledger/invariant assertions are not covered. |
| TC-LEV-014 | FR-LEV-009 | PASS | [test](../../apps/api/test/leave.e2e-spec.ts#L228) “enforces manager scope, self-approval, employee ownership, and cross-tenant isolation” · CI 52211201323. Foreign-tenant direct leave request detail returns 404. |
| TC-LEV-015 | FR-LEV-007 | PASS | [Batch 3C.2 test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L931) · Actions 52467200886 on `506de8b`. A fault after the balance write preserves PENDING status and rolls back balance, ledger and audit changes. A successful retry commits the approval. |
| TC-LEV-016 | FR-LEV-007 | PASS | [test](../../apps/api/test/leave.e2e-spec.ts#L185) “reserves balance on submit and moves pending to used on HR fallback approval” · CI 52211201323. Three days pending and nine available; duplicate approval 409 LEV_INVALID_STATE with one used-days move. |
| TC-LEV-017 | FR-LEV-015, BRULE-LEV-001..004 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-018 | FR-LEV-006/016 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L263) “rejects and cancels requests with exactly-once balance release” · CI 52211201323. Lifecycle endpoints and some balance changes asserted; repeated/concurrent ledger and precisely elapsed cancellation scenarios are separate. |
| TC-LEV-019 | FR-LEV-011 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L263) “rejects and cancels requests with exactly-once balance release” · CI 52211201323. Lifecycle endpoints and some balance changes asserted; repeated/concurrent ledger and precisely elapsed cancellation scenarios are separate. |
| TC-LEV-020 | FR-LEV-001 | PASS | [test](../../apps/api/test/leave.e2e-spec.ts#L168) “rejects invalid ranges, weekend-only ranges, overlaps, and insufficient balance” · CI 52211201323. Specific codes asserted for overlapping, reversed and weekend-only dates. |
| TC-LEV-021 | FR-LEV-002 | PASS | [test](../../apps/api/test/leave.e2e-spec.ts#L168) “rejects invalid ranges, weekend-only ranges, overlaps, and insufficient balance” · CI 52211201323. Specific codes asserted for overlapping, reversed and weekend-only dates. |
| TC-LEV-022 | FR-LEV-005/006 | PASS | [test](../../apps/api/test/leave.e2e-spec.ts#L185) “reserves balance on submit and moves pending to used on HR fallback approval” · CI 52211201323. Three days pending and nine available; duplicate approval 409 LEV_INVALID_STATE with one used-days move. |
| TC-LEV-023 | FR-LEV-007 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-024 | FR-LEV-010/011 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-025 | PERMISSION-MATRIX | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-026 | FR-LEV-013 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-027 | NFR privacy | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L228) “enforces manager scope, self-approval, employee ownership, and cross-tenant isolation” · CI 52211201323. Foreign request detail denied; balance and reason representation not independently inspected. |
| TC-LEV-028 | FR-LEV-004 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-029 | BRULE-LEV-007 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-030 | FR-LEV-008 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-031 | FR-LEV-009 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-032 | BRULE-LEV-014 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-LEV-033 | Open | BLOCKED | OQ-LEV-02 cancellation effective-date policy remains open. Classification (Batch 3C.2 §6, BA, read-only): NOT journey-exercised (steps 4–6 submit/approve/balance; cancel-APPROVED is SRS-LEV §7 A3). Amount/exactly-once/audit already decided by D-024; only effective date open (cancellation date PROPOSED, not approved). RC: can-ship-behind-default-with-risk-note (demo); must-resolve pre-commercial. Remains BLOCKED. |

### TC-ROLE

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-ROLE-001 | PERMISSION-MATRIX | PASS | [test](../../apps/api/test/attendance.e2e-spec.ts#L391) “enforces tenant and employee ownership on history” · CI 52211201323. Foreign employee history scope is denied; identity projection test confirms own-only result. |
| TC-ROLE-002 | D-015 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ROLE-003 | D-015 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ROLE-004 | D-005 | NOT RUN | [test](../../apps/web/e2e/mvp.spec.ts#L16) “redirects unauthenticated users to login” · CI 52211201323. Browser redirect is asserted, not the direct absent-token API error and code. |
| TC-ROLE-005 | D-009 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ROLE-006 | D-009; operative reference D-009 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L315) “rejects unauthorized updates and mass assignment” · CI 52211201323. Body tenant_id denial is tested for a PATCH; exact code/all sources/all endpoint combinations are separate assertions. |
| TC-ROLE-007 | PERMISSION-MATRIX §4 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-ROLE-008 | D-015 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |

### TC-WEB

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-WEB-001 | MVP step 1 | PASS | [[TASK-QA-001#Batch 3D release candidate verification]]. Fresh Chromium HR created an employee and provisioned the linked login for the same tenant. Historical UAT steps 3 and 5 remain separate. |
| TC-WEB-002 | NT-07 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-003 | AC-ATT-012 | PASS | [[TASK-QA-001#Batch 3D release candidate verification]]. Fresh Chromium HR rendered both correlated GPS event rows and the daily summary from the real API. Prior tenant-scope and historical UAT evidence remain valid. |
| TC-WEB-004 | AC-LEV-004 | PASS | [[TASK-QA-001#Batch 3D release candidate verification]]. Fresh Chromium Manager approved the exact direct-report request. The mobile transport read APPROVED and the reconciled balance. |
| TC-WEB-005 | MVP step 7 | PASS | [[TASK-QA-001#Batch 3D dashboard and device closure]]. Real HR dashboard rendered all four persisted tenant counts during the fresh correlated journey. The counts reflected provisioning, attendance, pending leave and exact approval. Chromium regression also verified the four/zero values and authorization. |
| TC-WEB-006 | D-008; operative reference D-050 | PASS | [[TASK-QA-001#Batch 3D release candidate verification]]. Actual Chromium TLS 1.3 verified Secure/HttpOnly refresh and Secure CSRF cookies, CSRF rejection checks, rotation, same-value CSRF expiry renewal and logout cookie clearance. |

### TC-MOB

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-MOB-001 | AC-ATT-001, D-011 | PASS | [[TASK-QA-001#Final physical Android acceptance]]. Physical SM-A266B Android 17, exact baseline QA debug APK, short-lived app-scoped QA TLS. Login, forced change and actual GPS clock-in passed; persisted accuracy 12.7 m. |
| TC-MOB-002 | FR-ATT-002 | PASS | [[TASK-QA-001#Final physical Android acceptance]]. Current physical GPS OUT returned 201 and appeared with the daily last-out in the same tenant. Historical UAT remains separate. |
| TC-MOB-003 | AC-ATT-003/004 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-MOB-004 | AC-LEV-001 | PASS | [[TASK-QA-001#Final physical Android acceptance]]. Current Android submitted one working day and displayed PENDING and 11 available. |
| TC-MOB-005 | AC-LEV-004, FR-LEV-008; operative reference D-007/D-018 | PASS | [[TASK-QA-001#Final physical Android acceptance]]. Current Android displayed APPROVED and 11 available after assigned Manager approval. Committed balance reconciled from 12 entitlement to 1 used and 0 pending, with the day reserved at submission. |
| TC-MOB-006 | AC-ATT-008 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-MOB-007 | D-008 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-MOB-008 | AC-ATT-003/004 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |

### TC-AUTH

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-AUTH-020 | AUTH §4.1/§4.2/§7; D-008 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-021 | AUTH §4.4; D-008 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-022 | AUTH §4.1/§4.5; D-008 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L289) “rotates refresh tokens and chains the family” · CI 52211201323. Rotation preserves the absolute anchor; expiry denial is covered separately. Repeated rotation across the full configured lifetime was not exercised. |
| TC-AUTH-023 | AUTH §5 (AUTH-P-06); DATABASE §4.3; D-008 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L248) “logs in an active tenant and stores only the refresh hash” · CI 52211201323. Hash at rest is verified; timing and logs are not jointly asserted. |
| TC-AUTH-024 | AUTH §4.4/§7 (AUTH-P-10); D-008; D-057 | PASS | Batch 3C.1c local [concurrent refresh](../../apps/api/test/auth.e2e-spec.ts) returned identical successors and unchanged `sid`, with two rows, one live tip and a matching predecessor pointer. [Grace recovery](../../apps/api/test/refresh-eligibility.e2e-spec.ts) compared the complete persisted family before and after retry. |
| TC-AUTH-025 | AUTH §4.4; D-008 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L337) “detects reuse outside the grace window and revokes the family” · CI 52211201323. Retry after the controlled grace timestamp returns reuse and revokes the family. |
| TC-AUTH-026 | AUTH §4.4; D-008 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L337) “detects reuse outside the grace window and revokes the family” · CI 52211201323. Revocation and successor rejection covered; token-reuse audit assertion absent. |
| TC-AUTH-027 | AUTH §4.2/§8.4 (AUTH-P-04); D-008 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-028 | AUTH §8.1 (AUTH-P-07); SECURITY §6; D-008; operative reference D-050 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L571) “uses cookie and CSRF transport for web without exposing refresh tokens in JSON” · CI 52211201323. Cookie issuance, JSON omission and CSRF subset covered; complete cookie attributes/HTTPS behavior not asserted. |
| TC-AUTH-029 | AUTH §8.1; SECURITY §6; operative reference D-050 | PASS | [Batch 3C.2 test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L561) · Actions 52467200886 on `506de8b`. Web refresh denies missing and foreign origin context with no cookie or session changes and accepts an allowed Referer. Web logout also denies missing and foreign origins and accepts the allowed origin (line 714). |
| TC-AUTH-030 | AUTH §8.1; SECURITY §6; operative reference D-050 | PASS | [Batch 3C.2 test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L561) · Actions 52467200886 on `506de8b`. Web refresh rejects missing and mismatched CSRF inputs with no cookie or session changes. The matching cookie/header pair succeeds with an allowed origin; logout also exercises a missing header and a successful matching pair (line 714). |
| TC-AUTH-031 | D-022; API §7 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-032 | D-022; API §7; operative reference D-046/D-054 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L643) “aggregates IPv6 by /64 and enforces the durable IP failed-attempt cap” · CI 52211201323. Failed-attempt IP cap returns 429/Retry-After; catalogue can be read as counting all attempts, while D-046 distinguishes the 20 failed-attempt cap from the coarse pre-verification cap. |
| TC-AUTH-033 | D-022; ADR-004 AUTH-P-11; operative reference D-053/D-054 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L539) “enforces the approved attempt thresholds through the durable ledger” · CI 52211201323. Lockout trigger/persistence covered; catalogue duration/release and complete Retry-After boundary are not jointly asserted. |
| TC-AUTH-034 | D-005; AUTH §7 (AUTH-P-12) | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L232) “rejects a suspended tenant only after valid credentials” · CI 52211201323. Suspended tenant responses are tested, not the disabled-user variants. |
| TC-AUTH-035 | AUTH §7; D-019 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L232) “rejects a suspended tenant only after valid credentials” · CI 52211201323. Suspended tenant responses are tested, not the disabled-user variants. |
| TC-AUTH-036 | AUTH §4.3/§7; D-019 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-037 | D-017; API §2/§7 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. 204 reset is asserted, but complete response/header, application log, audit and stored-hash privacy assertions are not combined. |
| TC-AUTH-038 | D-017; AUTH §4.6 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. Password replacement and forced flag covered; no old access/refresh session is exercised after administrator reset. |
| TC-AUTH-039 | D-014/D-017; API §7 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. Reset/login flag covered here; restricted access and completion are independently covered for a forced-change fixture and provisioned accounts. |
| TC-AUTH-040 | D-008/D-022; AUTH-P-05 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-041 | PERMISSION-MATRIX; D-015/D-017 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. In-tenant success, cross-tenant 404 and HR denial covered; Manager denial is not directly exercised here. |
| TC-AUTH-042 | D-014/D-022; AUTH §4.6; D-034 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L512) “restricts a forced-change session until the password is changed” · CI 52211201323. Current access works after required change; forced flag and revocation of other active families are not jointly observed in this test. |
| TC-AUTH-043 | AUTH §4.5 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-044 | AUTH §4.2/§7; TENANT NT-TEN-09 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-045 | AUTH §7 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-046 | AUTH §6/§8.2; MOBILE-ARCHITECTURE | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-047 | AUTH §7; D-022 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUTH-048 | AC-SYS-AUTH-17; AUTH §4.1/§4.5; TC-AUTH-022 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L289) “rotates refresh tokens and chains the family” · CI 52211201323. Rotation preserves the absolute anchor; expiry denial is covered separately. Repeated rotation across the full configured lifetime was not exercised. |
| TC-AUTH-049 | AC-SYS-AUTH-17; AUTH §4.4; TC-AUTH-024, TC-AUTH-025 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L314) “returns a successor access token inside the 30-second grace window” · CI 52211201323. The controlled time-based grace/reuse cases exist; manipulated client clock and successor identity expectations are not fully established. |
| TC-AUTH-050 | AC-SYS-AUTH-18; D-034 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L478) “changes the password, preserves the current family, and revokes other families” · CI 52211201323. Current family refreshes, other family is refused, and the new password works. |
| TC-AUTH-051 | AC-SYS-AUTH-18; D-034 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L478) “changes the password, preserves the current family, and revokes other families” · CI 52211201323. Old-family refresh is refused with 401; exact AUTH_SESSION_REVOKED and absence of explicit tokens are not separately asserted there. |
| TC-AUTH-052 | AC-SYS-AUTH-18; D-034; AC-SYS-AUD-04 | PASS | [Batch 3C.2 closure test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L1087) (local 20/20). KI-018 under D-034. Asserted the exact affected family set, count and reason, current and already revoked family preservation, actor and tenant attribution, rollback and secrecy in captured in-process logs and audit rows. |
| TC-AUTH-053 | AC-SYS-AUTH-17; D-034; TC-AUTH-022 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L363) “refuses refresh after the absolute session expiry” · CI 52211201323. Absolute cap returns 401 AUTH_SESSION_REVOKED even with an otherwise valid refresh. |

### TC-TEN

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-TEN-010 | TENANT §6; API §10; D-009; operative reference D-009 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L315) “rejects unauthorized updates and mass assignment” · CI 52211201323. Body tenant_id denial is tested for a PATCH; exact code/all sources/all endpoint combinations are separate assertions. |
| TC-TEN-011 | TENANT §8.5; AUTH §4.2 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-012 | TENANT §4.1/§4.2 | PASS | [test](../../apps/api/test/tenant-context.e2e-spec.ts#L138) “keeps concurrent request contexts separate” · CI 52211201323. Concurrent tenant contexts return only own rows; separate missing-context case denies. |
| TC-TEN-013 | TENANT §4.1 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-014 | TENANT §4.2; BACKEND §8.1 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-015 | TENANT §4.2 (TEN-OQ-01); BACKEND §8.1 | NOT RUN | [test](../../apps/api/test/tenant-context.e2e-spec.ts#L121) “requires tenantId for findUnique on enforced models” · CI 52211201323. Tenant-scoped uniqueness enforcement is exercised; a rewrite from id-only is not shown by this case. |
| TC-TEN-016 | TENANT §4.2/§5.2; NT-TEN-07 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-017 | TENANT §4.2/§7 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-018 | TENANT §8.2; BACKEND §8.3 | NOT RUN | [test](../../apps/api/test/tenant-context.e2e-spec.ts#L161) “does not claim isolation for raw SQL” · CI 52211201323. Raw SQL is an explicit reviewed exception to extension interception. Owner-supplied tenant predicate requires independent integration and static review; blanket rejection assumption is inaccurate. |
| TC-TEN-019 | TENANT §4.2 (TEN-P-04); BACKEND §8.1 | NOT RUN | [test](../../apps/api/test/tenant-context.e2e-spec.ts#L153) “applies the tenant predicate inside interactive transactions” · CI 52211201323. Tenant-scoped read asserted inside transaction; rollback and all transaction statements are separate coverage. |
| TC-TEN-020 | TENANT §6; API §10 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L274) “enforces detail scoping: tenant-wide, self, team, cross-tenant, and non-report” · CI 52211201323. Cross-tenant employee path is 404. Evidence is for the employee endpoint. |
| TC-TEN-021 | TENANT §7; NT-TEN-02 | PASS | [Batch 3C.2 test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L844) · Actions 52467200886 on `506de8b`. Direct cross-tenant updates and deletes return 404 and preserve the tenant B snapshot. |
| TC-TEN-022 | TENANT §7; NT-TEN-04 | PASS | [Batch 3C.2 test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L844) · Actions 52467200886 on `506de8b`. Cross-tenant leave approval returns 404 and preserves request status, balance, ledger and audit count. |
| TC-TEN-023 | TENANT §7; NT-TEN-11 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-024 | TENANT §6; NT-TEN-10 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L235) “lists tenant-scoped employees with filters and cursor pagination” · CI 52211201323. Tenant scoping of employee list is exercised; dashboard, counts, aggregate, groupBy and remaining modules are separate. |
| TC-TEN-025 | TENANT §3/§7 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-026 | TENANT §4.1/§7 (TEN-OQ-07) | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-027 | TENANT §5.2; NT-TEN-06 | PASS | [test](../../apps/api/test/tenant-integrity.e2e-spec.ts#L153) “keeps cross-tenant composite relationships rejected” · CI 52211201323. Database rejects a user whose employee FK belongs to a different tenant. |
| TC-TEN-028 | TENANT §8.3 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-029 | TENANT §6; API §10 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-TEN-030 | TENANT §7 | PASS | [test](../../apps/api/test/tenant-context.e2e-spec.ts#L76) “fails closed without tenant context for enforced models” · CI 52211201323. Repository read without context rejected (403). |

### TC-AUD

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-AUD-001 | DATABASE §4.4 (AUD-P-01); BACKEND §8.7 | NOT RUN | [test](../../apps/api/test/audit.e2e-spec.ts#L50) “records an attributed audit event with redacted metadata” · CI 52211201323. Synthetic audit redaction example covers password, refresh token and email keys; module-specific login/reset/change/personal fields/log surfaces and full actor schema remain partial. |
| TC-AUD-002 | ADR-004 AUD-P-02; DATABASE §4.4; BACKEND §8.10 | PASS | [Batch 3C.2 closure test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L1235) (local 20/20). The real retention writer persisted a descriptive SYSTEM row with no actor UUID in exact-SHA CI and the local rerun. The local leave approval also tried a forged client actor header and verified the authenticated Manager on the USER audit row (line 931). |
| TC-AUD-003 | DATABASE §9; D-008/D-024 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUD-004 | SECURITY §7/§8; D-017 | PASS | [Batch 3C.2 closure test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L446) (local 20/20). Actual committed login success and known/unknown login failure rows, reset rows and password-change rows were inspected for secrets. This criteria test covers payload secrecy. The unknown-identity pseudonym and actor convention remains an open audit contract gap. |
| TC-AUD-005 | SECURITY §9; D-023 | NOT RUN | [Batch 3C.2 test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L1166) · Actions 52467200886 on `506de8b`. The aggregate audit scan found no synthetic coordinates or matching field names. An actual attendance retention row is observed at line 1235, but its test does not assert the full precise-location field exclusion criterion. |
| TC-AUD-006 | BACKEND §8.7; SECURITY §9 | NOT RUN | [Batch 3C.2 test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L1166) · Actions 52467200886 on `506de8b`. Synthetic leave reason, decision note, address and phone markers were absent. Shape-aware before/after redaction coverage remains partial. |
| TC-AUD-007 | DATABASE §9; D-023 | NOT RUN | [test](../../apps/api/test/audit.e2e-spec.ts#L108) “purges rows older than the retention window” · CI 52211201323. Expired audit purge verified with a short test window; business-data isolation, idempotency and production retention assumptions are not part of this assertion. |
| TC-AUD-008 | PERMISSION-MATRIX; DATABASE §4.4 | NOT RUN | [test](../../apps/api/test/audit.e2e-spec.ts#L80) “keeps audit rows tenant-scoped” · CI 52211201323. Persistence query scope observed, not route permission enforcement. |
| TC-AUD-009 | BACKEND §5.4/§8.7 | PASS | [Batch 3C.2 closure test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L503) (local 20/20). Injected faults after auth audit writes roll back login session creation, logout revocation and password change with their audit rows (lines 503, 808 and 1087). Successful writes persist together. Leave approval verifies the business transaction and audit together (line 931). Attendance evidence covers event/day atomicity under the SA ruling. |
| TC-AUD-010 | AUTH §9; BACKEND §8.7 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-AUD-011 | AUTH §9 | NOT RUN | [test](../../apps/api/test/audit.e2e-spec.ts#L50) “records an attributed audit event with redacted metadata” · CI 52211201323. Synthetic audit redaction example covers password, refresh token and email keys; module-specific login/reset/change/personal fields/log surfaces and full actor schema remain partial. |
| TC-AUD-012 | DATABASE §9 | NOT RUN | [test](../../apps/api/test/audit.e2e-spec.ts#L108) “purges rows older than the retention window” · CI 52211201323. Expired audit purge verified with a short test window; business-data isolation, idempotency and production retention assumptions are not part of this assertion. |
| TC-AUD-013 | DATABASE §9 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |

### TC-WL

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-WL-001 | PERMISSION-MATRIX §3/§4; ADR-004; API `/work-locations` | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L115) “creates, lists, reads, and updates work locations with split permissions” · CI 52211201323. Relevant location CRUD and permission split exercised; the exact full role/input/audit matrix is not asserted. |
| TC-WL-002 | PERMISSION-MATRIX | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L115) “creates, lists, reads, and updates work locations with split permissions” · CI 52211201323. Relevant location CRUD and permission split exercised; the exact full role/input/audit matrix is not asserted. |
| TC-WL-003 | PERMISSION-MATRIX; ADR-004; D-006 | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L115) “creates, lists, reads, and updates work locations with split permissions” · CI 52211201323. Relevant location CRUD and permission split exercised; the exact full role/input/audit matrix is not asserted. |
| TC-WL-004 | PERMISSION-MATRIX (M-07) | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L115) “creates, lists, reads, and updates work locations with split permissions” · CI 52211201323. Relevant location CRUD and permission split exercised; the exact full role/input/audit matrix is not asserted. |
| TC-WL-005 | ADR-004; API §3 (conflict, see §8); operative reference API-CONTRACT M-07 | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L115) “creates, lists, reads, and updates work locations with split permissions” · CI 52211201323. Canonical read permissions are reconciled by OpenAPI/API-CONTRACT M-07; a complete role matrix under the current three-way read grant is not asserted. |
| TC-WL-006 | TENANT §6; D-009 | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L115) “creates, lists, reads, and updates work locations with split permissions” · CI 52211201323. Relevant location CRUD and permission split exercised; the exact full role/input/audit matrix is not asserted. |
| TC-WL-007 | API §6; DATABASE §4.7 | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L115) “creates, lists, reads, and updates work locations with split permissions” · CI 52211201323. Relevant location CRUD and permission split exercised; the exact full role/input/audit matrix is not asserted. |
| TC-WL-008 | DATABASE §4.7; D-006 | NOT RUN | [test](../../apps/api/test/attendance.e2e-spec.ts#L414) “applies work-location schedule overrides and falls back to tenant defaults” · CI 52211201323. Location schedule override and tenant fallback covered; full configuration, time zone rendering and other policy dimensions remain partial. |
| TC-WL-009 | TENANT §6 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WL-010 | BACKEND §8.7 | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L115) “creates, lists, reads, and updates work locations with split permissions” · CI 52211201323. Relevant location CRUD and permission split exercised; the exact full role/input/audit matrix is not asserted. |

### TC-SET

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-SET-001 | PERMISSION-MATRIX; API `/company-settings` | PASS | [test](../../apps/api/test/work-location.e2e-spec.ts#L174) “reads and updates company settings with Company Admin permission” · CI 52211201323. Company Admin success for read/update. |
| TC-SET-002 | PERMISSION-MATRIX | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L174) “reads and updates company settings with Company Admin permission” · CI 52211201323. Company settings path is exercised; role and cross-tenant cases, input combinations, audit and business effects have only partial or no targeted assertions. |
| TC-SET-003 | TENANT §6 | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L174) “reads and updates company settings with Company Admin permission” · CI 52211201323. Company settings path is exercised; role and cross-tenant cases, input combinations, audit and business effects have only partial or no targeted assertions. |
| TC-SET-004 | TENANT §6 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SET-005 | API §6 | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L174) “reads and updates company settings with Company Admin permission” · CI 52211201323. Company settings path is exercised; role and cross-tenant cases, input combinations, audit and business effects have only partial or no targeted assertions. |
| TC-SET-006 | D-006/D-007 | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L174) “reads and updates company settings with Company Admin permission” · CI 52211201323. Company settings path is exercised; role and cross-tenant cases, input combinations, audit and business effects have only partial or no targeted assertions. |
| TC-SET-007 | PERMISSION-MATRIX | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L174) “reads and updates company settings with Company Admin permission” · CI 52211201323. Company settings path is exercised; role and cross-tenant cases, input combinations, audit and business effects have only partial or no targeted assertions. |
| TC-SET-008 | BACKEND §8.7 | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L174) “reads and updates company settings with Company Admin permission” · CI 52211201323. Company settings path is exercised; role and cross-tenant cases, input combinations, audit and business effects have only partial or no targeted assertions. |
| TC-SET-009 | API §7 | NOT RUN | [test](../../apps/api/test/work-location.e2e-spec.ts#L174) “reads and updates company settings with Company Admin permission” · CI 52211201323. Company settings path is exercised; role and cross-tenant cases, input combinations, audit and business effects have only partial or no targeted assertions. |

### TC-LEV

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-LEV-034 | AC-LEV-013, AC-LEV-016; DATABASE §8.4 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L302) “prevents double deduction under concurrent approval” · CI 52211201323. Same request approved concurrently yields 200/409 and single used-days movement; distinct requests racing for last days and exhaustive ledger/invariant assertions are not covered. |
| TC-LEV-035 | AC-LEV-005, AC-LEV-010, AC-LEV-018; D-018; DATABASE §8.4 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L263) “rejects and cancels requests with exactly-once balance release” · CI 52211201323. Lifecycle endpoints and some balance changes asserted; repeated/concurrent ledger and precisely elapsed cancellation scenarios are separate. |
| TC-LEV-036 | AC-LEV-009, AC-LEV-019; D-024 | NOT RUN | [test](../../apps/api/test/leave.e2e-spec.ts#L263) “rejects and cancels requests with exactly-once balance release” · CI 52211201323. Lifecycle endpoints and some balance changes asserted; repeated/concurrent ledger and precisely elapsed cancellation scenarios are separate. |

### TC-SYS

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-SYS-001 | D-049; D-050; TC-AUTH-001; operative reference D-049/D-050 | NOT RUN | [test](../../apps/web/e2e/mvp.spec.ts#L21) “logs in, restores the session on reload, and logs out” · CI 52211201323. Company-code Web login and session verified; this Web test never asserts response principal metadata. |
| TC-SYS-002 | D-019; AUTH §4.3; TC-AUTH-002; operative reference D-049 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L212) “resolves accounts within the company_code tenant only” · CI 52211201323. Same email in two tenants; wrong tenant/password pairing denied; selected tenant/user confirmed. |
| TC-SYS-003 | D-049; TC-AUTH-003; operative reference D-049 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L162) “returns 400 COMPANY_CODE_REQUIRED when company_code is missing” · CI 52211201323. Shared email without company code returns 400 COMPANY_CODE_REQUIRED. |
| TC-SYS-004 | D-019; TC-AUTH-004, TC-AUTH-036; operative reference D-049 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L185) “returns the generic 401 for an unknown tenant” · CI 52211201323. Adjacent unknown-email and wrong-password tests assert the same status and code. |
| TC-SYS-005 | AC-SYS-AUTH-01; TC-AUTH-020 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-006 | AC-SYS-AUTH-02; TC-AUTH-016, TC-AUTH-023 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L289) “rotates refresh tokens and chains the family” · CI 52211201323. Rotation, successor and family anchor are tested; stale-token behavior is covered separately and the grace window requires careful contract reconciliation. |
| TC-SYS-007 | AC-SYS-AUTH-03; TC-AUTH-024; D-057 | PASS | Batch 3C.1c local [concurrent refresh](../../apps/api/test/auth.e2e-spec.ts) and [grace recovery](../../apps/api/test/refresh-eligibility.e2e-spec.ts) verified the same credential and family, one successor and one active tip, and unchanged lifetime, timestamps and revocation state on retry. |
| TC-SYS-008 | AC-SYS-AUTH-04; TC-AUTH-025, TC-AUTH-026 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L337) “detects reuse outside the grace window and revokes the family” · CI 52211201323. Revocation and successor rejection covered; token-reuse audit assertion absent. |
| TC-SYS-009 | AC-SYS-AUTH-05; TC-AUTH-022 | PASS | [test](../../apps/api/test/auth.e2e-spec.ts#L363) “refuses refresh after the absolute session expiry” · CI 52211201323. Absolute cap returns 401 AUTH_SESSION_REVOKED even with an otherwise valid refresh. |
| TC-SYS-010 | AUTH §4.5; TC-AUTH-017, TC-AUTH-043 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-011 | D-017; AC-SYS-AUTH-13; TC-AUTH-010, TC-AUTH-037, TC-AUTH-040 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. 204 reset is asserted, but complete response/header, application log, audit and stored-hash privacy assertions are not combined. |
| TC-SYS-012 | D-017; TC-AUTH-038 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. Password replacement and forced flag covered; no old access/refresh session is exercised after administrator reset. |
| TC-SYS-013 | D-014, D-017; TC-AUTH-039, TC-AUTH-042 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. Reset/login flag covered here; restricted access and completion are independently covered for a forced-change fixture and provisioned accounts. |
| TC-SYS-014 | PERMISSION-MATRIX; NT-13; TC-AUTH-041 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L529) “allows only user:manage to reset a password in the tenant” · CI 52211201323. In-tenant success, cross-tenant 404 and HR denial covered; Manager denial is not directly exercised here. |
| TC-SYS-015 | AC-SYS-AUTH-09; D-022; TC-AUTH-031 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-016 | AC-SYS-AUTH-11; D-022; TC-AUTH-032; operative reference D-046/D-054 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L643) “aggregates IPv6 by /64 and enforces the durable IP failed-attempt cap” · CI 52211201323. Failed-attempt IP cap returns 429/Retry-After; catalogue can be read as counting all attempts, while D-046 distinguishes the 20 failed-attempt cap from the coarse pre-verification cap. |
| TC-SYS-017 | AC-SYS-AUTH-10; D-022; TC-AUTH-033; operative reference D-053/D-054 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L539) “enforces the approved attempt thresholds through the durable ledger” · CI 52211201323. Lockout trigger/persistence covered; catalogue duration/release and complete Retry-After boundary are not jointly asserted. |
| TC-SYS-018 | AC-SYS-AUTH-08; D-005; TC-AUTH-034 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L232) “rejects a suspended tenant only after valid credentials” · CI 52211201323. Suspended tenant responses are tested, not the disabled-user variants. |
| TC-SYS-019 | AC-SYS-AUTH-07; TC-AUTH-035 | NOT RUN | [test](../../apps/api/test/auth.e2e-spec.ts#L232) “rejects a suspended tenant only after valid credentials” · CI 52211201323. Suspended tenant responses are tested, not the disabled-user variants. |
| TC-SYS-020 | AC-SYS-AUTH-12; TC-AUTH-028, TC-AUTH-029, TC-AUTH-030; operative reference D-050 | PASS | [Batch 3C.2 test](../../apps/api/test/batch3c2-security.e2e-spec.ts#L561) · Actions 52467200886 on `506de8b`. Web refresh rejects missing or foreign origin context and missing or mismatched double-submit inputs without honoring the refresh cookie. Allowed origin context and matching inputs succeed. |
| TC-SYS-021 | AC-SYS-TEN-02; D-009; TC-TEN-001, TC-TEN-002, TC-TEN-010; operative reference D-009 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L315) “rejects unauthorized updates and mass assignment” · CI 52211201323. Body tenant_id denial is tested for a PATCH; exact code/all sources/all endpoint combinations are separate assertions. |
| TC-SYS-022 | AC-SYS-TEN-01; D-009; TC-TEN-020, TC-TEN-021 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-023 | AC-SYS-TEN-05; TC-TEN-014, TC-TEN-015, TC-TEN-025 | NOT RUN | [test](../../apps/api/test/tenant-context.e2e-spec.ts#L121) “requires tenantId for findUnique on enforced models” · CI 52211201323. Tenant-scoped uniqueness enforcement is exercised; a rewrite from id-only is not shown by this case. |
| TC-SYS-024 | AC-SYS-TEN-06; TC-TEN-018 | NOT RUN | [test](../../apps/api/test/tenant-context.e2e-spec.ts#L161) “does not claim isolation for raw SQL” · CI 52211201323. Raw SQL is an explicit reviewed exception to extension interception. Owner-supplied tenant predicate requires independent integration and static review; blanket rejection assumption is inaccurate. |
| TC-SYS-025 | AC-SYS-TEN-07; TC-TEN-012, TC-TEN-013 | PASS | [test](../../apps/api/test/tenant-context.e2e-spec.ts#L138) “keeps concurrent request contexts separate” · CI 52211201323. Concurrent tenant contexts return only own rows; separate missing-context case denies. |
| TC-SYS-026 | AC-SYS-TEN-04; TC-TEN-030 | PASS | [test](../../apps/api/test/tenant-context.e2e-spec.ts#L76) “fails closed without tenant context for enforced models” · CI 52211201323. Repository read without context rejected (403). |
| TC-SYS-027 | AC-SYS-TEN-03; TC-TEN-016, TC-TEN-017, TC-TEN-027 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-028 | AC-SLICE-05; PERMISSION-MATRIX §4 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-029 | AC-SLICE-05; D-015; PERMISSION-MATRIX; NT-18 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-030 | AC-SLICE-05; PERMISSION-MATRIX; NT-17 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-031 | AC-SLICE-06; AC-EMP-008; NT-19; TC-EMP-033 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-032 | AC-SLICE-05; BRULE-EMP-010; AC-EMP-018; TC-EMP-034 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L315) “rejects unauthorized updates and mass assignment” · CI 52211201323. Employee update denial and immutable employee_no rejection verified; identities/roles/account properties are not all exercised. |
| TC-SYS-033 | AC-EMP-API-011; NT-08; TC-AUTH-018 | NOT RUN | [test](../../apps/web/e2e/mvp.spec.ts#L16) “redirects unauthenticated users to login” · CI 52211201323. Browser redirect is asserted, not the direct absent-token API error and code. |
| TC-SYS-034 | AC-SYS-AUD-04, AC-SYS-AUD-06; D-017, D-023 | NOT RUN | [test](../../apps/api/test/audit.e2e-spec.ts#L50) “records an attributed audit event with redacted metadata” · CI 52211201323. Synthetic audit redaction example covers password, refresh token and email keys; module-specific login/reset/change/personal fields/log surfaces and full actor schema remain partial. |
| TC-SYS-035 | AC-SYS-TEN-09; TC-AUTH-044, TC-TEN-011 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-036 | D-029; AC-SLICE-05; FRONTEND §6.1; operative reference D-029 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L380) “provisions an employee account that authenticates and completes forced change” · CI 52211201323. Creation/link/role and Manager-role rejection/linked collision are asserted; audit, other privileged roles and duplicate login email are not all asserted. |
| TC-SYS-037 | D-029; PERMISSION-MATRIX; AC-EMP-023; operative reference D-029 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L380) “provisions an employee account that authenticates and completes forced change” · CI 52211201323. Creation/link/role and Manager-role rejection/linked collision are asserted; audit, other privileged roles and duplicate login email are not all asserted. |
| TC-SYS-038 | D-029 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-039 | D-029; D-009 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-040 | D-029; AC-SYS-AUD-04; operative reference D-029 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L380) “provisions an employee account that authenticates and completes forced change” · CI 52211201323. Creation/link/role and Manager-role rejection/linked collision are asserted; audit, other privileged roles and duplicate login email are not all asserted. |
| TC-SYS-041 | D-031; D-015; AC-EMP-010; operative reference D-031 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L274) “enforces detail scoping: tenant-wide, self, team, cross-tenant, and non-report” · CI 52211201323. Manager direct-report detail returns 200; endpoint is a read operation. |
| TC-SYS-042 | D-031 as clarified by D-058; AC-EMP-026 | PASS | Batch 3C.1c local [employee scope test](../../apps/api/test/emp.e2e-spec.ts#L274) verified HTTP 200 with only the linked own record, cursor/limit and search/status/department constraints, and an empty page when the link is absent. Direct-report detail succeeds, non-report and cross-tenant detail are denied. |
| TC-SYS-043 | D-031; AC-EMP-011; NT-18 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L274) “enforces detail scoping: tenant-wide, self, team, cross-tenant, and non-report” · CI 52211201323. One non-report denial and cross-tenant 404 are covered; the full peer/superior/unknown-ID catalogue cases are not separately asserted. |
| TC-SYS-044 | D-033; AUD-P-01; SECURITY §7 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-045 | D-033; AUTH-P-13 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-046 | D-033 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-047 | D-033 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-SYS-048 | AC-EMP-027; AC-EMP-API-016; D-029; operative reference D-029 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L380) “provisions an employee account that authenticates and completes forced change” · CI 52211201323. Company Admin without user:provision gets 403 AUTH_FORBIDDEN. |
| TC-SYS-049 | AC-EMP-API-017; D-029; operative reference D-029 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L380) “provisions an employee account that authenticates and completes forced change” · CI 52211201323. Creation/link/role and Manager-role rejection/linked collision are asserted; audit, other privileged roles and duplicate login email are not all asserted. |

### TC-EMP

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-EMP-001 | AC-EMP-001; AC-EMP-API-001; AC-EMP-BE-001 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L195) “creates an employee in the principal tenant and rejects a duplicate employee_no” · CI 52211201323. 201, identifier and status verified; list round trip and audit actor not jointly asserted by this test. |
| TC-EMP-002 | AC-EMP-020; AC-EMP-API-004 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L195) “creates an employee in the principal tenant and rejects a duplicate employee_no” · CI 52211201323. ACTIVE default and duplicate NIP 409. |
| TC-EMP-003 | AC-EMP-019; AC-EMP-BE-017 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L215) “rejects invalid creation status and cross-tenant references” · CI 52211201323. A rejected RESIGNED create and one foreign department reference are covered; all status/reference variants and persisted non-change are separate. |
| TC-EMP-004 | FR-EMP-001; BRULE-EMP-004 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-005 | AC-EMP-002; AC-EMP-API-005; V-EMP-05a, V-EMP-06 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-006 | AC-EMP-014; V-EMP-07a | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-007 | AC-EMP-003; AC-EMP-API-002; AC-EMP-BE-002 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L195) “creates an employee in the principal tenant and rejects a duplicate employee_no” · CI 52211201323. ACTIVE default and duplicate NIP 409. |
| TC-EMP-008 | AC-EMP-BE-003; FR-EMP-002 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-009 | AC-EMP-021; AC-EMP-API-003 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L352) “rejects a duplicate work email within the tenant” · CI 52211201323. Duplicate non-null email returns the expected code; multiple NULL values are not an explicit assertion. |
| TC-EMP-010 | V-EMP-03a; AC-EMP-API-005, AC-EMP-API-013 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-011 | AC-EMP-013; AC-EMP-API-009; AC-EMP-BE-016 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L324) “rejects manager self-assignment and cycles” · CI 52211201323. Error codes asserted for self and cycle; before/after persistence not asserted. |
| TC-EMP-012 | AC-EMP-013; FR-EMP-010 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L324) “rejects manager self-assignment and cycles” · CI 52211201323. Error codes asserted for self and cycle; before/after persistence not asserted. |
| TC-EMP-013 | AC-EMP-005; V-EMP-09; AC-EMP-BE-006 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L215) “rejects invalid creation status and cross-tenant references” · CI 52211201323. A rejected RESIGNED create and one foreign department reference are covered; all status/reference variants and persisted non-change are separate. |
| TC-EMP-014 | AC-EMP-012; AC-EMP-BE-008 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-015 | AC-EMP-BE-007; FR-EMP-009 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-016 | AC-EMP-BE-005; V-EMP-15; FR-EMP-013; operative reference D-009 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L315) “rejects unauthorized updates and mass assignment” · CI 52211201323. Body tenant_id denial is tested for a PATCH; exact code/all sources/all endpoint combinations are separate assertions. |
| TC-EMP-017 | AC-EMP-017; FR-EMP-013 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L235) “lists tenant-scoped employees with filters and cursor pagination” · CI 52211201323. List tenant, filter and cursor cases are exercised, but catalogue role, precise page-size and all filter combinations remain partial. |
| TC-EMP-018 | AC-EMP-015; AC-EMP-API-006; AC-EMP-BE-011, AC-EMP-BE-012 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L235) “lists tenant-scoped employees with filters and cursor pagination” · CI 52211201323. List tenant, filter and cursor cases are exercised, but catalogue role, precise page-size and all filter combinations remain partial. |
| TC-EMP-019 | AC-EMP-015; FR-EMP-003; BRULE-EMP-001 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L235) “lists tenant-scoped employees with filters and cursor pagination” · CI 52211201323. List tenant, filter and cursor cases are exercised, but catalogue role, precise page-size and all filter combinations remain partial. |
| TC-EMP-020 | AC-EMP-015; V-EMP-13 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-021 | FR-EMP-004 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L274) “enforces detail scoping: tenant-wide, self, team, cross-tenant, and non-report” · CI 52211201323. Tenant HR, self, and an authorized direct report detail return 200. |
| TC-EMP-022 | AC-EMP-009; FR-EMP-007 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L274) “enforces detail scoping: tenant-wide, self, team, cross-tenant, and non-report” · CI 52211201323. Tenant HR, self, and an authorized direct report detail return 200. |
| TC-EMP-023 | AC-EMP-010; FR-EMP-008 | PASS | [test](../../apps/api/test/emp.e2e-spec.ts#L274) “enforces detail scoping: tenant-wide, self, team, cross-tenant, and non-report” · CI 52211201323. Tenant HR, self, and an authorized direct report detail return 200. |
| TC-EMP-024 | AC-EMP-011; FR-EMP-008; NT-18 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L274) “enforces detail scoping: tenant-wide, self, team, cross-tenant, and non-report” · CI 52211201323. One non-report denial and cross-tenant 404 are covered; the full peer/superior/unknown-ID catalogue cases are not separately asserted. |
| TC-EMP-025 | AC-EMP-004; AC-EMP-API-007; AC-EMP-BE-004 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L274) “enforces detail scoping: tenant-wide, self, team, cross-tenant, and non-report” · CI 52211201323. One non-report denial and cross-tenant 404 are covered; the full peer/superior/unknown-ID catalogue cases are not separately asserted. |
| TC-EMP-026 | AC-EMP-006; FR-EMP-005; AC-EMP-BE-015 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L296) “updates allowed fields, applies status deactivation, and blocks rehire” · CI 52211201323. Name edit, deactivation stamp and blocked rehire covered; historical rows, sessions, exact update time and audit remain partly unverified. |
| TC-EMP-027 | AC-EMP-007; FR-EMP-006; AC-EMP-BE-013 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L296) “updates allowed fields, applies status deactivation, and blocks rehire” · CI 52211201323. Name edit, deactivation stamp and blocked rehire covered; historical rows, sessions, exact update time and audit remain partly unverified. |
| TC-EMP-028 | AC-EMP-014; V-EMP-07c; AC-EMP-BE-018 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L296) “updates allowed fields, applies status deactivation, and blocks rehire” · CI 52211201323. Name edit, deactivation stamp and blocked rehire covered; historical rows, sessions, exact update time and audit remain partly unverified. |
| TC-EMP-029 | AC-EMP-API-014; AC-EMP-API-013 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L315) “rejects unauthorized updates and mass assignment” · CI 52211201323. Employee update denial and immutable employee_no rejection verified; identities/roles/account properties are not all exercised. |
| TC-EMP-030 | AC-EMP-021; V-EMP-05b, V-EMP-09 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-031 | V-EMP-03a | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L315) “rejects unauthorized updates and mass assignment” · CI 52211201323. Employee update denial and immutable employee_no rejection verified; identities/roles/account properties are not all exercised. |
| TC-EMP-032 | AC-EMP-016; FR-EMP-014, FR-EMP-016; BRULE-EMP-008 | NOT RUN | [test](../../apps/api/test/audit.e2e-spec.ts#L50) “records an attributed audit event with redacted metadata” · CI 52211201323. Synthetic audit redaction example covers password, refresh token and email keys; module-specific login/reset/change/personal fields/log surfaces and full actor schema remain partial. |
| TC-EMP-033 | AC-EMP-008; AC-EMP-API-010; AC-EMP-BE-014; NT-19 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-034 | AC-EMP-018; BRULE-EMP-010 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L315) “rejects unauthorized updates and mass assignment” · CI 52211201323. Employee update denial and immutable employee_no rejection verified; identities/roles/account properties are not all exercised. |
| TC-EMP-035 | V-EMP-01; AC-EMP-API-011 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-036 | V-EMP-02; AC-EMP-API-011 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-EMP-037 | Open | BLOCKED | OQ-EMP-07 defines no optimistic-concurrency precondition. Classification (Batch 3C.2 §6, BA, read-only): NOT journey-exercised (step 1 create; concurrent update path unused in demo script). RC: deferrable-post-MVP; must-decide pre-commercial multi-admin use. Unblocker: founder detect-and-reject vs last-write-wins policy; mechanism (ETag/updated_at) SA-specified. Remains BLOCKED. |
| TC-EMP-038 | D-030; OQ-EMP-04; operative reference D-030 | NOT APPLICABLE | D-030 explicitly defers complex transitions and rehire rules beyond the approved baseline. Basic status and rehire rejection remain covered separately. |
| TC-EMP-039 | FR-EMP-009; AC-EMP-API-013; D-029 | NOT RUN | [test](../../apps/api/test/emp.e2e-spec.ts#L315) “rejects unauthorized updates and mass assignment” · CI 52211201323. Employee update denial and immutable employee_no rejection verified; identities/roles/account properties are not all exercised. |

### TC-WEB-EMP

| Scenario ID | Requirement or approved decision | Result | Evidence and checkpoint |
|---|---|---|---|
| TC-WEB-EMP-001 | AC-SLICE-01; D-019; operative reference D-049/D-050 | PASS | [test](../../apps/web/e2e/mvp.spec.ts#L21) “logs in, restores the session on reload, and logs out” · CI 52211201323. Company-code login reaches employee list. |
| TC-WEB-EMP-002 | AC-SLICE-01; D-049 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-003 | D-049 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-004 | D-005; AC-SYS-AUTH-07/08 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-005 | AC-SLICE-03; D-014, D-017 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-006 | AC-SLICE-02 | NOT RUN | [test](../../apps/web/e2e/mvp.spec.ts#L21) “logs in, restores the session on reload, and logs out” · CI 52211201323. Logout redirects, but browser Back behavior not asserted. |
| TC-WEB-EMP-007 | AC-SLICE-06; FR-EMP-003; AC-EMP-015 | NOT RUN | [test](../../apps/web/e2e/mvp.spec.ts#L21) “logs in, restores the session on reload, and logs out” · CI 52211201323. Employee list renders a fixture employee; filter/cursor/sensitive-column matrix is separate. |
| TC-WEB-EMP-008 | AC-SLICE-06; AC-EMP-001 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-009 | AC-SLICE-06; V-EMP-03a/03b/04 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-010 | FR-EMP-004; FR-EMP-016 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-011 | AC-EMP-006; AC-EMP-API-014 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-012 | AC-EMP-007, AC-EMP-014 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-013 | PERMISSION-MATRIX; D-015; OQ-FE-14 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-014 | PERMISSION-MATRIX; D-010 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-015 | D-009; AC-EMP-004 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-016 | AC-SLICE-02; D-008; TC-WEB-006, TC-AUTH-028 | NOT RUN | [test](../../apps/web/e2e/mvp.spec.ts#L21) “logs in, restores the session on reload, and logs out” · CI 52211201323. Reload restores session and logout redirects; browser storage/CSRF/expiry assertions are not directly exercised. |
| TC-WEB-EMP-017 | AC-SLICE-01…07 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-018 | D-031; PERMISSION-MATRIX | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |
| TC-WEB-EMP-019 | D-029 | NOT RUN | No assertion matched to the complete criterion at this checkpoint. |

## Commands executed

No test suite was re-run to build the baseline record. The CI run executed the existing unfiltered backend Jest suite, Flutter suite and Playwright suite. This audit checked the catalogue identifier set against the traceability rows and inspected linked assertions. See [[TASK-QA-001]] for separate local commands and evidence.

## Defects and contract differences

- **Manager employee list (TC-SYS-042).** D-031 states Manager detail-only. The accepted employee scoping test verifies 200 on GET /employees with only the manager’s own record. This provides no evidence of an employee-data leak to the manager. The expected API behavior versus self-read semantics requires owner adjudication before changing either authorization behavior or catalogue status.
- **Concurrent refresh successor count (TC-AUTH-024 and TC-SYS-007).** The accepted test verifies a grace recovery chain with three total family rows and one active tip. The catalogue and [[AUTHENTICATION-ARCHITECTURE]] §4.4 describe reusing the existing successor. D-032/AUTH-P-10 governs the approved grace. This is an observed contract mismatch, with no evidence here of cross-session credential use or revocation bypass. Adjudicate the precise outcome before changing implementation or test expectations.
- D-049 supersedes any residual optional-company-code wording derived from D-019. D-050 governs the explicit transport and cookie/body separation. D-052 finalizes M2/M5 and D-051 covers the M3 tenant-foreign-key disposition. Historical notes do not reopen these decisions.
- D-055 governs timezone precedence and D-056 establishes server timestamp authority; older open-question wording for TC-ATT-022/023 is superseded to that extent. Specific unexercised cases remain NOT RUN. D-046/D-054 distinguish IP failed-attempt limits and coarse pre-verification limits.
- D-029 controls provisioning separately from user administration. D-030 defers complex status transitions and rehire. D-034 controls password-change revocation and leaves the current family usable.

## Untested / blocked areas

- Next security-focused candidates: full CSRF origin and token matrix, tenant/subject-to-session principal mismatch rejection and audit, cross-tenant mutation outcomes with untouched target data, and leave rollback under injected transaction failure. These require direct assertions before claiming end-to-end assurance.
- Batch 3C adds direct permission-metadata regression and insert-only fixture safety outside the existing catalogue ID set. See [[TASK-QA-001]] for their local evidence. These tests do not close the broader role-matrix rows.
- Confirm absence of credentials, sensitive location and unnecessary personal data in logs and audit across authentication and attendance paths. The existing generic redaction tests do not cover the full matrix.
- Physical device GPS permission/accuracy/unavailability, app restart, offline behavior, and launcher residuals sit in the later Batch 3D scope. Historical UAT remains separate evidence.
- Catalogue cases linked to individual open questions or deferred policy remain explicit in the table. Legal review, production security review and target-hardware Argon2id benchmark remain release work under D-023/D-032.

## Residual risk

Catalogue rows without a matched complete assertion remain NOT RUN. Green CI and historical UAT do not close the two observed contract differences or the untested sensitive-data and transaction cases. No architecture, schema, permissions, or founder decisions were changed by this traceability inventory.

## Batch 3C.1 supplemental execution evidence

Local checkpoint `9859c7b` followed the accepted four-job baseline on [Actions run 52246315030](https://github.com/alvinyusuf/neo-hris/actions/runs/52246315030). The following evidence supplements the 303-row baseline without treating partial assertions as full dispositions.

| Scenario or contract | Local executed assertion | Disposition impact |
|---|---|---|
| TC-AUTH-017 and TC-SYS-010; D-008 | [Immediate access rejection after logout](../../apps/api/test/session-authorization.e2e-spec.ts#L98) | Adds a protected-access assertion. Browser cookie expiry remains separate. |
| TC-AUTH-019 and TC-AUTH-050; D-034 | [Current family preserved and other family denied](../../apps/api/test/session-authorization.e2e-spec.ts#L108) | Adds access-token evidence to prior refresh and password evidence. |
| TC-AUTH-026 and TC-SYS-008; D-008 | [Rotation and access rejection after reuse](../../apps/api/test/session-authorization.e2e-spec.ts#L116) | Protected-access assertion verified. Does not close the distinct reuse-audit assertion. |
| AUTH §4.2; D-005 | [Signed identity mismatch, inactive accounts, live role and password status](../../apps/api/test/session-authorization.e2e-spec.ts#L142) | Baseline red and corrected green establish the bounded guard behavior. |
| TC-AUTH-024 and TC-SYS-007; AUTH-P-10 | Sequential retry returned a different credential and three rows in a local probe, consistent with prior concurrent row-count evidence. Sliding expiry and disabled/suspended grace probes also failed. | FAIL retained. See [[TASK-QA-001#Batch 3C.1 session security and contract adjudication]]. |
| TC-SYS-042; D-031 | Source confirmed intersection of own identity, tenant, and requested filters. Prior E2E still establishes 200 with one own row. | FAIL retained pending founder approval. |

## Batch 3C.1b supplemental refresh evidence

The 303 catalogue dispositions remain unchanged. The [permanent eligibility tests](../../apps/api/test/refresh-eligibility.e2e-spec.ts) exercise sliding expiry on presented and successor credentials, absolute expiry, live account status and concurrent logout. Seven previously failing cases pass locally after the correction. This supplements TC-AUTH-022, TC-AUTH-053, TC-SYS-009 and the AUTH §4.4 lifecycle evidence. TC-AUTH-024 and TC-SYS-007 remain FAIL because eligible grace recovery still rotates again. TC-SYS-042 remains FAIL pending explicit D-031 clarification. See [[TASK-QA-001#Batch 3C.1b refresh issuance hardening]].

## Batch 3C.2 Wave-1 execution evidence

[Actions run 52467200886](https://github.com/alvinyusuf/neo-hris/actions/runs/52467200886) passed four jobs on `506de8b`. The backend log reports 158/158 across 18 suites and records the SYSTEM attendance-retention audit row. Six fully exercised scenarios now pass. TC-AUD-002 moves to NOT RUN because the SYSTEM criterion is verified and the USER override criterion still needs execution evidence. See [[TASK-QA-001#Wave-1 checkpoint on 506de8b]] for review findings and remaining audit evidence.

## Batch 3C.2 closure evidence

The local closure suite passed 20/20 on fresh PostgreSQL with 14/14 migrations. TC-AUD-002, TC-AUD-004, TC-AUD-009 and TC-AUTH-052 join the six dispositions recorded above. The four founder-dependent BLOCKED cases retain their dispositions. TC-AUTH-011 still needs deployed logging evidence and TC-WEB-006 still needs HTTPS behavior. The presence of audit rows is verified independently of the pending anonymous attribution contract decision. See [[TASK-QA-001#Batch 3C.2 closure verification]].

## Batch 3D release candidate evidence

The exact-SHA baseline `3efbe251` passed four jobs in [Actions run 52478744067](https://github.com/alvinyusuf/neo-hris/actions/runs/52478744067). Fresh TLS and production-mode reset logging checks closed TC-WEB-006 and TC-AUTH-011 within their recorded scope. TC-WEB-005 is an observed failure. Four founder-dependent scenarios remain BLOCKED and current-build physical Android acceptance remains NOT RUN. See [[TASK-QA-001#Batch 3D release candidate verification]].

## Batch 3D dashboard closure evidence

The accepted baseline is `b01ecd1` with [Actions run 52482460732](https://github.com/alvinyusuf/neo-hris/actions/runs/52482460732) green 4/4. Dashboard remediation passed full backend E2E 167/167, Chromium 13/13, and a fresh correlated seven-step synthetic journey with a verified fixture reset. TC-WEB-005 changed to PASS on local execution. Four founder-dependent scenarios remain BLOCKED. The physical Android case stays NOT RUN. See [[TASK-QA-001#Batch 3D dashboard and device closure]].

## Final physical Android evidence

Exact-SHA Actions 52662179580 passed for `5139359`. A physical Android completed all seven correlated demo steps using the isolated, certificate-validating QA APK and real GPS. TC-MOB-001/005 passed, and TC-MOB-002/004 have current-build evidence. See [[TASK-QA-001#Final physical Android acceptance]].

## Recommendation

Batch 3C.1c resolves the three historical FAIL dispositions above under D-057 and D-058. The 70-test local focused run established their complete assertions. See [[TASK-QA-001#Batch 3C.1c AUTH-P-10 and Manager scope]]. Batch 3D resolved the dashboard failure locally. The current physical acceptance is now complete. The technical verdict is READY FOR CONTROLLED DEMO RC, with founder acceptance and verification of the eventual committed SHA pending.

## Related documents

[[TEST-STRATEGY]], [[TASK-QA-001]], [[TASK-UAT-001]], [[DECISION-REGISTER]], [[API-CONTRACT]], [[PERMISSION-MATRIX]], [[AUTHENTICATION-ARCHITECTURE]].

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-28 | Added initial 303-row evidence inventory for the accepted Batch 3B baseline. | qa |
| 2026-12-28 | Added Batch 3C.1 session regressions and retained AUTH-P-10 and D-031 adjudication. | orchestrator |
| 2026-12-29 | Added Batch 3C.1b eligibility evidence without changing the 303 dispositions. | orchestrator |
| 2026-12-29 | Recorded Batch 3C.1c local PASS evidence for TC-AUTH-024, TC-SYS-007 and TC-SYS-042 under D-057 and D-058. | orchestrator |
| 2026-12-29 | Recorded Batch 3C.2 Wave-1 dispositions against exact-SHA Actions evidence. | orchestrator |
| 2026-12-29 | Added four closure PASS dispositions from the local disposable database suite and retained the four founder-dependent blocks. | orchestrator |
| 2026-12-29 | Recorded Batch 3D exact-SHA baseline and local operational dispositions. | orchestrator |
| 2026-12-30 | Recorded the direct dashboard PASS and retained the four founder-dependent blocks. | orchestrator |
| 2026-12-30 | Recorded the final current-build physical Android journey and QA TLS evidence. | orchestrator |
