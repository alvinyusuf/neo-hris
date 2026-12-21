---
id: DEC-SYS-001-D019-AMEND-V4
type: decision-proposal
status: approved
owner: SA
created: 2026-12-19
updated: 2026-12-20
tags: [hris, sys, authentication, identity, d019, amendment, v4]
---

# D-019 AMENDMENT V4 — FOUNDER-APPROVED 2026-12-20 (D-049)

> Founder granted final approval on 2026-12-20; it is recorded as D-049 in
> [[DECISION-REGISTER]]. D-019's original text is preserved as history. SYS-001
> implementation remains subject to the implementation gate (M3 disposition,
> Prisma drift verification, explicit authorization); Increment A is not started.
> Previous versions: [[SYS001-D019-AMENDMENT-PROPOSAL-V2]],
> [[SYS001-D019-AMENDMENT-PROPOSAL-V3]].

## 1. D-019 saat ini
"Login uses company code + email + password. Company code is optional when the email uniquely identifies one tenant and required by hosted clients when it matches multiple tenants. Authentication errors do not disclose tenant existence or membership. Tenant context is established server-side; client tenant IDs are never trusted."

## 2. Keputusan founder yang disetujui (final 2026-12-20)
1. Identity model `(tenant_id, normalized_email)`.
2. Login contract `{company_code, email, password}` untuk Web, Mobile, API.
3. `company_code` kanonik, immutable stored, alias input-only.
4. Normalisasi email + functional unique index `(tenant_id, lower(email))`.
5. Session lifecycle + retensi MVP 30 hari.
6. Dependencies dan SYS-001 ownership.
7. Transition window 90 hari, configurable.
8. Forgot-password wajib `company_code`.
9. Employee transfer: account terpisah per tenant pada Slice 1.
10. Duplicate active attempt: `409 AUTH_ATTEMPT_IN_PROGRESS` (proposed; registrasi pending).
11. Production retention: OPEN.
12. Restricted-token lifetime: OPEN.

## 3. Koreksi wajib dari V3
1. Missing `company_code` → `400 COMPANY_CODE_REQUIRED`; malformed `company_code` → `400 BAD_REQUEST`; malformed `email` and other request-shape failures → `422 VALIDATION_FAILED` (founder-selected M1 remediation, Option D).
2. T0/T2 membedakan **reservation ownership** dan **database transaction ownership**.
3. Password verification di luar database transaction.
4. T2 mengunci reservation dan menyimpan final outcome + counter mutation secara atomik.
5. Duplicate T2 tidak menggandakan counter atau session.
6. Global lock order: `LEDGER → ACCOUNT → IP → USER → FAMILY → SESSION`.
7. `auth_attempts` dan `auth_attempt_events` adalah platform-owned SYS security tables dengan `tenant_id` untuk tenant-scoped identity.
8. Semua referensi error code, HTTP status, dan threshold konsisten.

## 4. Teks amendment lengkap (V4)

### 4.1 Identity model
"Authentication identity is `(tenant_id, normalized_email)`. `company_code` is the canonical login identifier. A person may hold separate accounts in multiple tenants with independent passwords, sessions, recovery, and lockout. Multi-tenant employment is supported through those separate accounts. No global person entity is introduced."

### 4.2 Login contract
"`POST /auth/login` accepts `{ company_code, email, password }` for Web, Mobile, and API. The server resolves the tenant from `company_code`; a client-supplied tenant ID is never trusted. Email-only login is prohibited. Web receives the refresh token only through the HttpOnly cookie; Mobile receives it in the JSON body; both share the same identity resolution. Forgot-password also requires `company_code` and returns one generic response."

### 4.3 Company code
"Canonical ASCII `[a-z0-9-]`, 3–63 characters, case-insensitive, globally unique, immutable when stored. Display name and URL slug are separate and may change. Aliases, if any, are input-only and mapped to the canonical value before lookup or lockout keying. Suspended tenants still resolve (403 after password verification); unknown codes return the generic credential error."

### 4.4 Email normalization and uniqueness
"One function on every write and lookup: trim; Unicode NFC; split at the last `@`; domain UTS#46 to ASCII lowercase; local part ASCII dot-atom only in Slice 1, lowercased for comparison; no dot/plus stripping. `users.email` is `text`. Uniqueness is tenant-scoped and enforced by a functional unique index `(tenant_id, lower(email))`; `citext` is not used. Global email uniqueness is not required."

### 4.5 Employee lifecycle (Slice 1)
"Employee transfer between tenants creates a new account in the target tenant and deactivates the old one; `tenant_id` is not moved on a live account. Termination deactivates the tenant account and revokes its sessions. Multiple memberships are separate accounts."

### 4.6 Error response contract
| Condition | HTTP / code |
|---|---|
| Missing `company_code` | `400 COMPANY_CODE_REQUIRED` |
| Malformed `company_code` | `400 BAD_REQUEST` |
| Malformed `email` | `422 VALIDATION_FAILED` |
| Unknown tenant, unknown email, or wrong password | `401 AUTH_INVALID_CREDENTIALS` (generic, dummy Argon2) |
| Correct password but user/tenant disabled | `403 AUTH_ACCOUNT_DISABLED` |
| Authenticated, forced change pending | `403 AUTH_PASSWORD_CHANGE_REQUIRED` |
| Access token expired | `401 AUTH_TOKEN_EXPIRED` |
| Missing/invalid access token | `401 AUTH_UNAUTHENTICATED` |
| Session revoked / absolute expired / inactive on refresh | `401 AUTH_SESSION_REVOKED` |
| Refresh reuse outside grace | `401 AUTH_TOKEN_REUSED` |
| Throttled or locked | `429 AUTH_RATE_LIMITED` + `Retry-After` |
| Duplicate active attempt | `409 AUTH_ATTEMPT_IN_PROGRESS` (proposed; pending registration) |
| CSRF failure or permission denied | `403 AUTH_FORBIDDEN` |
| Password policy failure | `400 AUTH_PASSWORD_POLICY` |
| Other request-shape validation on password endpoints | `422 VALIDATION_FAILED` |
Rule: `401` = identity/credential not established (including stale/revoked session credentials); `403` = identity established but account state or action denied. `AUTH_ATTEMPT_IN_PROGRESS` is a **proposed** code pending SA approval and registration in [[API-CONTRACT]] §7: it is not part of the official error registry, and OpenAPI must not document it as an official `409` response until it is registered.

Note (M1 remediation, founder Option D, 2026-12-20): `company_code` and `email` have different mappings because their established API contract conventions differ. Malformed `company_code` follows the generic malformed-input convention (`400 BAD_REQUEST`, [[API-CONTRACT]] §7). Malformed `email` follows the semantic field-validation convention (`422 VALIDATION_FAILED`; see `AC-EMP-API-005`), and `422` is the registered status for `VALIDATION_FAILED`. This is not a general rule that all malformed inputs must use `400`.

### 4.7 Lockout and attempt ledger
"Account-wide lockout applies per authentication identity under AUTH-P-11 and D-039 (attempts 1–5 evaluated; 6–10 counted and 429; the 10th sets a 15-minute block). State lives in `auth_attempts`; ledger `auth_attempt_events` has a unique server-issued `attempt_id`. Both are platform-owned SYS security tables; tenant-scoped rows carry `tenant_id` (it is `NULL` only for pre-resolution/platform attempts and is never supplied by a client) and are explicitly exempted in the TEN-P-02 registry. Global lock order for every transaction is LEDGER → ACCOUNT → IP → USER → FAMILY → SESSION."

### 4.8 T0/T2 transaction contract
"Reservation ownership belongs to the logical request identified by `attempt_id` and survives across database transactions. Database transaction ownership is the PostgreSQL transaction holding row locks; it exists only during T0 and T2 and never during password verification.

T0 (one transaction): `INSERT INTO auth_attempt_events(attempt_id, outcome='ADMITTED', ...) ON CONFLICT DO NOTHING`; on conflict, read the stored outcome (ADMITTED → `409 AUTH_ATTEMPT_IN_PROGRESS` (proposed code), final → return it); then ACCOUNT admission (lock/read/normalize) and IP admission in the order ACCOUNT → IP; on rejection, update the reservation to the final rejection outcome; commit.

Password verification: outside any database transaction.

T2 (one transaction): `SELECT ... FROM auth_attempt_events WHERE attempt_id=:id FOR UPDATE`; require `outcome='ADMITTED'` (otherwise read and return the final outcome); lock ACCOUNT then IP; re-check with one post-lock timestamp; apply counter increments or the guarded reset; create at most one session; update the reservation to the final outcome; commit. A second T2 blocks on the row lock, then sees the final outcome and performs no mutation and creates no session. Ledger and counter mutations commit or roll back together."

### 4.9 Sessions and retention
"Access JWT 15 minutes; sliding refresh 7 days; immutable absolute anchor 30 days; 30-second grace; 5-second leeway; SHA-256 refresh hash; reuse detection revokes the family; sessions are tenant-bound. Self-service change preserves the current family and revokes others (D-034); admin reset revokes all target families and forces a change (D-014/D-017). Session rows are retained 30 days after absolute expiry for the MVP/demo and cleaned by a SYS-001 CLI invoked by an external scheduler; SYS-004 owns audit retention. Production retention remains OPEN pending legal/security verification."

### 4.10 Tenant isolation and pre-auth boundary
"Tenant context comes only from the authenticated session/user. Before ALS exists, only the SYS `AuthRepository` may access `users`, `sessions`, tenant lookup, `auth_attempts`, and `auth_attempt_events`. `AuthGuard` sets `req.principal`; SYS-002 establishes ALS and owns the Prisma tenant extension. No client-supplied tenant is trusted."

### 4.11 Transition policy (FF-02)
"Company code is required from enforcement day; there is no email-only fallback at any time. Missing code returns `400 COMPANY_CODE_REQUIRED`; malformed `company_code` returns `400 BAD_REQUEST`. Compatibility window: configurable `AUTH_COMPANY_CODE_TRANSITION_UNTIL` (90 days, founder-approved). The server behavior does not change at the deadline; the deadline ends support for unmodified client versions. End criteria: all supported Web, Mobile, and API clients send the code."

### 4.12 Dependencies and non-goals
"SYS-001 owns `tenants.status`, `auth_attempts`, `auth_attempt_events`, and the KI-013 session fields; Migrations A/B/C are separate. Dependencies: `@node-rs/argon2`, `@nestjs/jwt`, dev `supertest`/`@nestjs/testing`. Non-goals: slug-based login, email-only fallback, global email uniqueness, tenant switching within a session, RLS in Slice 1."

## 5. Perubahan dari V3
1. Error code: `400 COMPANY_CODE_REQUIRED` (missing code), `400 BAD_REQUEST` (malformed company code), `422 VALIDATION_FAILED` (malformed email/request shape) — M1 remediated per founder Option D.
2. Ditambahkan `409 AUTH_ATTEMPT_IN_PROGRESS` untuk duplicate active attempt (proposed; pending registrasi).
3. Ditambahkan §4.8 T0/T2 contract dengan pemisahan reservation ownership vs transaction ownership.
4. Password verification ditegaskan di luar database transaction.
5. T2 mengunci reservation, menulis final outcome + counter mutation + session secara atomik; duplicate T2 tidak menggandakan.
6. Global lock order diselaraskan `LEDGER → ACCOUNT → IP → USER → FAMILY → SESSION`.
7. `auth_attempts`/`auth_attempt_events` diklasifikasikan platform-owned SYS security tables dengan `tenant_id` untuk tenant-scoped rows.
8. Transition window 90 hari dan forgot-password company code dicatat.
9. Employee transfer Slice 1 dicatat.
10. Production retention dan restricted-token lifetime tetap OPEN.

## 6. Open Questions
1. RESOLVED 2026-12-20: founder granted final approval (D-049); retained here for the historical trail.
2. Restricted-token lifetime (belum ada nilai; fitur yang bergantung tidak boleh diimplementasikan dengan asumsi).
3. Production session retention.
4. Registrasi kode `COMPANY_CODE_REQUIRED` dan `AUTH_ATTEMPT_IN_PROGRESS` di API-CONTRACT (`BAD_REQUEST` dan `VALIDATION_FAILED` sudah terdaftar). `AUTH_ATTEMPT_IN_PROGRESS` tetap proposed dan belum menjadi response contract resmi sampai diregistrasi dan disetujui SA (M5).
5. `employees.email` enforcement.
6. Prisma composite self-relation runtime drift.
7. `tenant_id` pada `auth_attempts`/`auth_attempt_events`: nullable untuk pre-resolution rows; index dan cleanup per tenant. Catatan lama yang menyatakan tabel ini tanpa `tenant_id` (tenant hanya di HMAC key) sudah usang dan harus dikoreksi di dokumennya sendiri; amendment ini tidak menutup M2.

## 7. Residual risks
- Within-tenant lockout DoS (admin unlock mitigates, not eliminates).
- Shared-NAT IP collateral.
- IPv6 `/64` rotation.
- Timing equivalence is statistical evidence, not proof.
- Anchor immutability is application-enforced only.
- Dummy Argon2 timing depends on equal parameters.
- Cross-tenant inference through IP/rate-limit crossover remains possible at the margins; not accepted.

## 8. Acceptance criteria (proposed; none validated)
1. Same email in two tenants → independent identities, passwords, sessions, lockout.
2. Locking one tenant credential does not lock another.
3. Unknown tenant and unknown email → identical 401 status/body/Retry-After with dummy Argon2.
4. 403 disabled only after correct password.
5. 429 uniform across known/unknown identities.
6. Recovery for one tenant never reveals another.
7. Sessions and refresh rotation are tenant-bound.
8. Duplicate active attempt → 409, no double counter, no duplicate session.
9. Final ledger outcome immutable.
10. No email-only fallback.

## Related documents
[[DECISION-REGISTER]], [[SYS001-D019-AMENDMENT-PROPOSAL-V3]],
[[SYS001-FOUNDER-DECISION-RECONCILIATION]], [[AUTHENTICATION-ARCHITECTURE]],
[[DATABASE-DESIGN]], [[API-CONTRACT]], [[ADR-004-sys-security-parameters]],
[[TASK-SYS-001]], [[KNOWN-ISSUES]].
