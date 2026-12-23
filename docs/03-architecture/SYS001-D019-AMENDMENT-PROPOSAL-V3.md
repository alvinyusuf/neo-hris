---
id: DEC-SYS-001-D019-AMEND-V3
type: decision-proposal
status: proposed
owner: SA
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, identity, d019, amendment, v3]
---

# PROPOSED AMENDMENT TO D-019 (V3) — NOT YET FOUNDER-APPROVED

> Proposal. D-019 resmi TIDAK diubah. D-038–D-048 sudah terdaftar, tetapi amendment ini belum.
> TASK-SYS-001 tetap BLOCKED. Increment A belum diotorisasi.
> Versi sebelumnya: [[SYS001-D019-AMENDMENT-PROPOSAL-V2]] (dipertahankan sebagai histori).

## 1. D-019 saat ini
"Login uses company code + email + password. Company code is optional when the email uniquely identifies one tenant and required by hosted clients when it matches multiple tenants. Authentication errors do not disclose tenant existence or membership. Tenant context is established server-side; client tenant IDs are never trusted."

## 2. Input founder yang sudah disetujui (2026-12-19)
- `company_code` kanonik dan wajib untuk web/mobile/API (D-038).
- Stored company code immutable; alias hanya input yang dipetakan (D-040).
- Email `text`, normalisasi aplikasi, functional unique index `(tenant_id, lower(email))` (D-041).
- Lockout Opsi A (D-039); retention 30 hari demo (D-044); admin unlock untuk DoS (D-045); IP cap + `/64` (D-046); protokol timing (D-047).

## 3. Perubahan dari V2
1. **Error mapping 401/403 diselesaikan** dengan tabel eksplisit dan aturan "401 = identitas belum terbukti; 403 = identitas terbukti tetapi state/aksi ditolak".
2. **Transition policy FF-02** ditambahkan: tidak ada fallback email-only; periode kompatibilitas adalah masa upgrade client dengan deadline dan error non-disclosing.
3. **FF-09 ledger contract** dilengkapi: unique attempt_id, reservation-first, atomic T0/T2, global lock order, duplicate handling, late T2, immutable outcomes, pre-auth exemption.
4. **Session retention** ditegaskan 30 hari pasca-absolute untuk MVP/demo; production tetap open.
5. **Disposable DB cleanup** ditegaskan hanya untuk database yang dibuat pengujian ini.
6. Referensi cross-document diperbarui ke D-038–D-048.

## 4. Teks amendment lengkap (final draft)

### 4.1 Identity model
"Authentication identity is `(tenant_id, normalized_email)`. `company_code` is the canonical login identifier. A person may hold separate accounts in multiple tenants with independent passwords, sessions, recovery, and lockout. Multi-tenant employment is supported through those separate accounts. No global person entity is introduced."

### 4.2 Login contract
"`POST /auth/login` accepts `{ company_code, email, password }` for Web, Mobile, and API. The server resolves the tenant from `company_code`; a client-supplied tenant ID is never trusted. Email-only login is prohibited. Web receives the refresh token only through the HttpOnly cookie; Mobile receives it in the JSON body; both share the same identity resolution."

### 4.3 Company code
"Canonical ASCII `[a-z0-9-]`, 3–63 characters, case-insensitive, globally unique, immutable when stored. Display name and URL slug are separate and may change. Aliases, if any, are input-only and mapped to the canonical value before lookup or lockout keying. Suspended tenants still resolve (403 after password verification); unknown codes return the generic credential error."

### 4.4 Email normalization and uniqueness
"One function on every write and lookup: trim; Unicode NFC; split at the last `@`; domain UTS#46 to ASCII lowercase; local part ASCII dot-atom only in Slice 1, lowercased for comparison; no dot/plus stripping. `users.email` is `text`. Uniqueness is tenant-scoped and enforced by a functional unique index `(tenant_id, lower(email))`; `citext` is not used. Global email uniqueness is not required."

### 4.3/4.5 Error response contract
"401 AUTH_INVALID_CREDENTIALS: unknown company code, unknown email, wrong password, or ambiguity. The same generic body and dummy Argon2id verification are used.
403 AUTH_ACCOUNT_DISABLED: the password verified but the user or tenant is inactive/suspended. Disclosure is permitted only to a holder of the correct password.
403 AUTH_PASSWORD_CHANGE_REQUIRED: authenticated but a forced change is pending.
429 AUTH_RATE_LIMITED: throttled or locked, uniform `Retry-After` for known and unknown identities.
401 AUTH_TOKEN_EXPIRED / AUTH_UNAUTHENTICATED / AUTH_SESSION_REVOKED / AUTH_TOKEN_REUSED: access/refresh session errors.
403 AUTH_FORBIDDEN: authenticated but lacks permission, or CSRF failure.
Rule: 401 means identity/credential not established; 403 means identity is established (valid credential or session) but the account state or action is denied."

### 4.6 Lockout and attempt ledger
"Account-wide lockout applies per authentication identity under AUTH-P-11 and D-039 (attempts 1–5 evaluated; 6–10 counted and 429; the 10th sets a 15-minute block). State lives in `auth_attempts`; ledger `auth_attempt_events` has a unique server-issued `attempt_id`; T0 is the admission transaction (reservation inserted before any counter mutation, then IP/account admission) and T2 is the post-verification accounting transaction; counters mutate only in the reservation owner's transaction; T0 and T2 each commit ledger and counters atomically; a duplicate attempt reads the stored outcome (if still ADMITTED and not owned, it returns a generic conflict or waits for the final outcome; the exact code is an Open Question); a late T2 aborts if the ledger row was removed by retention; global lock order is LEDGER → ACCOUNT → IP → USER → FAMILY → SESSION; a duplicate attempt reads the stored outcome and mutates nothing; a late T2 aborts if the ledger row is gone; final outcomes are immutable; the pre-authentication `AuthRepository` exemption is explicit in the SYS-002 registry and tested. Without the ledger, increments are at-least-once (over-count is safe); exactly-once is not claimed."

### 4.7 Transition policy (FF-02)
"Company code is required from enforcement day. There is no email-only fallback at any time. Missing company code returns `422 VALIDATION_FAILED` with a field detail and upgrade guidance (no email-only resolution). Compatibility window: configurable `AUTH_COMPANY_CODE_TRANSITION_UNTIL` (proposed 90 days; founder to confirm) during which old client versions are supported for upgrade. The server behavior does not change at the deadline; the deadline ends support for unmodified clients. End criteria: all supported Web, Mobile, and API clients send the code. A per-request fallback is never enabled."

### 4.8 Sessions and retention
"Access JWT 15 minutes; sliding refresh 7 days; immutable absolute anchor 30 days; 30-second grace; 5-second leeway; SHA-256 refresh hash; reuse detection revokes the family; sessions are tenant-bound. Self-service change preserves the current family and revokes others (D-034); admin reset revokes all target families and forces a change (D-014/D-017). Session rows are retained 30 days after absolute expiry for the MVP/demo and cleaned by a SYS-001 CLI invoked by an external scheduler; SYS-004 owns audit retention. Production retention remains open pending legal/security verification."

### 4.9 Tenant isolation and pre-auth boundary
"Tenant context comes only from the authenticated session/user. Before ALS exists, only the SYS `AuthRepository` may read `users`, `sessions`, tenant lookup, `auth_attempts`, and `auth_attempt_events` (the latter two are platform security tables, not tenant-owned); `AuthGuard` sets `req.principal` and SYS-002 establishes ALS and owns the Prisma tenant extension. No client-supplied tenant is trusted."

### 4.10 Dependencies and scope
"SYS-001 owns `tenants.status`, `auth_attempts`, and the KI-013 session fields; Migrations A/B/C are separate. Dependencies: `@node-rs/argon2`, `@nestjs/jwt`, dev `supertest`/`@nestjs/testing`."

### 4.11 Non-goals
"No slug-based login, no email-only fallback, no global email uniqueness, no tenant switching within a session, no RLS in Slice 1."

## 5. Open questions
1. Founder approval of this exact text (required).
2. Transition deadline value (proposed 90 days).
3. Forgot-password: company code mandatory? (Recommended.)
4. Employee transfer semantics (new account vs move).
5. Restricted-token lifetime and refresh bound.
6. Production session retention.
7. Prisma composite self-relation runtime proof (Prisma schema valid; SET NULL via trigger verified; drift not yet).
8. Whether `employees.email` gets the same case-insensitive enforcement.

## 6. Residual risks
- Within-tenant account lockout DoS (mitigated by admin unlock, not eliminated).
- Shared-NAT IP collateral and alias-mapping errors; the attempt bucket is keyed by canonical company code + normalized email (tenant-specific), so cross-tenant account lockout is not part of this design.
- IPv6 `/64` rotation residual.
- Shared-NAT collateral.
- Timing equivalence is statistical evidence, not proof.
- `users.email` case-insensitive uniqueness depends on the functional index migration.
- Anchor immutability is application-enforced only.
- Dummy Argon2 timing depends on equal parameters.

## 7. Acceptance criteria (proposed; none validated)
1. Same email in two tenants → independent identities, passwords, sessions, lockout.
2. Locking one tenant credential does not lock another.
3. Unknown tenant and unknown email → identical 401 status/body/`Retry-After` behavior with dummy Argon2.
4. 403 disabled only after a correct password.
5. 429 uniform across known/unknown identities.
6. Recovery for one tenant never reveals another.
7. Sessions and refresh rotation are tenant-bound.
8. Concurrent attempts cannot exceed the account-wide cap by an unbounded amount.
9. No email-only fallback.
10. Ledger duplicate attempt does not double-increment; final outcome is immutable.

## Related documents
[[DECISION-REGISTER]], [[SYS001-D019-AMENDMENT-PROPOSAL-V2]],
[[SYS001-FOUNDER-DECISION-RECONCILIATION]], [[AUTHENTICATION-ARCHITECTURE]],
[[DATABASE-DESIGN]], [[API-CONTRACT]], [[ADR-004-sys-security-parameters]],
[[TASK-SYS-001]], [[KNOWN-ISSUES]].
