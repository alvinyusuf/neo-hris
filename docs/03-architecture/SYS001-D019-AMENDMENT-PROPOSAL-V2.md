---
id: DEC-SYS-001-D019-AMEND-V2
type: decision-proposal
status: proposed
owner: SA
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, identity, d019, amendment]
---

# PROPOSED AMENDMENT TO D-019 (v2) — NOT YET FOUNDER-APPROVED

> This is a proposal. It does not amend, register, or supersede D-019. D-019 remains
> in force unchanged. D-038 is registered (2026-12-19); the D-019 amendment itself is not registered or approved. SYS1-FD-11 is not approved.
> TASK-SYS-001 remains BLOCKED. No repository decision record was modified.
>
> Founder-approved inputs (2026-12-19), not yet a registered amendment: mandatory
> company code for web/mobile/API; immutable stored company code with input-only
> aliases mapped before keying; application email normalization with functional
> unique index `(tenant_id, lower(email))`. The amendment text still requires
> review and registration.

## 1. Current D-019 contract
"D-019: Login uses company code + email + password. Company code is optional when the email uniquely identifies one tenant and required by hosted clients when it matches multiple tenants. Authentication errors do not disclose tenant existence or membership. Tenant context is established server-side; client tenant IDs are never trusted." ([[DECISION-REGISTER]])

## 2. Reason for amendment
The optional company code creates an ambiguous-email path. Under strict account-wide lockout (R1), any bucket shared across tenants enables cross-tenant lockout DoS (R3), while any tenant-scoped bucket reached only after resolution creates a lock-boundary enumeration oracle (R2). The V16–V18 assessments demonstrated this incompatibility. Option B (approved as a direction) removes the ambiguity by requiring the tenant identifier and keeping credentials tenant-owned.

## 3. Proposed replacement contract
"Login uses company code + email + password for every client (web, mobile, API). The company code identifies the tenant credential namespace; it is not tenant context. The authentication identity is `(tenant_id, normalized_email)`. The same normalized email may exist in several tenants as independent credentials with independent passwords, sessions, recovery, and lockout state; one person may hold several such accounts. There is no email-only fallback. Authentication errors do not disclose tenant existence, account existence, or membership and use uniform responses with dummy password verification. Tenant context for an authenticated request is established server-side from the session/user; client-supplied tenant IDs are never trusted. Multi-tenant employment is supported through separate per-tenant accounts."

## 4. Identity model
- `Authentication Identity = (tenant_id, normalized_email)`.
- `User` belongs to one tenant; `Employee` is tenant-owned; `users.employee_id` links them within the tenant.
- One person may have multiple accounts. No global person entity (none exists in the architecture).
- Email uniqueness remains tenant-scoped: `UNIQUE (tenant_id, email)`.

## 5. Login contract
Request `POST /auth/login { company_code, email, password }`.
1. Canonicalize company code and normalize email.
2. Resolve tenant by canonical company code. On no match, use a dummy tenant id and continue.
3. Look up `(tenant_id, email)` with one query shape; on no match use a dummy hash.
4. Check the account bucket `(canonical code, normalized email)`; if blocked → `429 AUTH_RATE_LIMITED` + `Retry-After`.
5. Verify Argon2id exactly once (real/dummy, same parameters).
6. Invalid → `401 AUTH_INVALID_CREDENTIALS`.
7. Valid but inactive/locked user or suspended tenant → `403 AUTH_ACCOUNT_DISABLED`.
8. Valid active → tokens (restricted if `must_change_password`).
Unknown code, unknown email, wrong password, and any future ambiguity return the same generic response with comparable work. Web and mobile differ only in token transport (cookie vs body), governed by the Origin/CSRF contract.

## 6. Company-code resolution
- Canonical: trim, case-insensitive, ASCII `[a-z0-9-]`, 3–63 chars, stored canonical, unique.
- Authoritative login identifier: `company_code`. `slug` remains display/URL if retained; [[DATABASE-DESIGN]] §4.1 has been reconciled (2026-12-19) to state that the slug is separate and not implemented in Slice 1.
- No aliases at authentication unless mapped to one canonical code before key derivation. Renames are a founder decision.
- Suspended tenant resolves and returns 403 after password verification; unknown returns generic 401.

## 7. Email normalization
`normalizeEmail`: trim, NFC, split at last `@`, domain lowercase + IDNA ASCII, local part lowercase for comparison, no dot/plus stripping. Used by registration, login, and recovery. `text` vs `citext` is not equivalent. The founder approved on 2026-12-19 the functional unique index `(tenant_id, lower(email))` instead of `citext`; it is not yet implemented and needs a migration and duplicate-data scan.

## 8. Lockout semantics
- Bucket: `HMAC(secret,'acct:'||canonicalCode||':'||normalizedEmail)`; IP: `HMAC(secret,'ip:'||canonicalIp)`.
- Parameters unchanged (5/15 min account, 20/15 min IP, 15-min lock after 10). The interpretation was approved by the founder on 2026-12-19 (FF-05 Option A): attempts 1–5 verify the password; 6–10 are counted and rejected with 429; the 10th sets `blocked_until`; >10 defensively blocked. Numeric thresholds are unchanged.
- Success clears only this identity's bucket. Failures 401/429 never clear. Concurrent attempts use an atomic upsert/row lock. Expiry uses `blocked_until` and a fresh window.

## 9. Pre-resolution security behavior
The account key uses the canonical company code, not the resolved tenant id, so it is computable before resolution and uniform for known/unknown codes. Since a canonical code maps one-to-one to a tenant (and aliases map first), this is equivalent to the tenant identity. Different representations cannot create separate budgets if normalization is idempotent and applied everywhere. Unknown codes lock a bucket no tenant owns; responses remain uniform. Cross-tenant lockout is impossible because the code is in the key. See [[SYS001-OPTION-B-CONTRACT-CLOSURE]] §7. R1/R2/R3 are conditionally satisfiable; no runtime validation exists.

## 10. Password recovery
Company code mandatory; unknown tenant/email → identical generic response and dummy work. Token bound to `(tenant_id, user_id)`, single-use, hashed, short-lived. Reset revokes all target families in that tenant and sets `must_change_password`. No cross-tenant disclosure. Email delivery deferred in MVP; admin-assisted reset is D-014/D-017.

## 11. Employee lifecycle
Second tenant → new employee+user; leaving/termination → deactivate and revoke; transfer → recommended new account in the target tenant and deactivate the old (founder decision); rehire → reactivate or new account with old sessions revoked; deactivated accounts cannot authenticate; recovery only in the owning tenant. No global person.

## 12. Session and refresh-token lifecycle
15-min access, 7-day sliding refresh, 30-day absolute anchor, 30-second grace, 5-second leeway, SHA-256 hash at rest, reuse detection, family revocation. Sessions are tenant-owned; `sessions.tenant_id` is authoritative. Refresh looks up by hash without a tenant filter, reads the row tenant, and validates `tid`/`sub`; mismatch revokes. No client tenant is used. KI-013 fields (`absolute_expires_at`, `rotated_at`, unique hash, indexes, self-relation) are required.

## 13. Error and response behavior
`401 AUTH_INVALID_CREDENTIALS` (unknown/ambiguous/wrong password), `401 AUTH_UNAUTHENTICATED` (missing/expired token), `401 AUTH_SESSION_REVOKED` (revoked/absolute/inactive), `401 AUTH_TOKEN_REUSED`, `403 AUTH_ACCOUNT_DISABLED`, `403 AUTH_PASSWORD_CHANGE_REQUIRED`, `429 AUTH_RATE_LIMITED`, `400 AUTH_PASSWORD_POLICY`, `422 VALIDATION_FAILED` (request shape), `403 AUTH_FORBIDDEN` (CSRF/permission). No `AUTH_SESSION_EXPIRED`. Bodies do not reveal existence. `Retry-After` is uniform across resolution paths.

## 14. Abuse protection
- Account-wide lockout (mandatory) per tenant identity.
- IP window limit and trusted-proxy IP derivation.
- Dummy Argon2 with equal parameters and equal query shape for timing.
- Monitoring/alerting for distributed stuffing, audit correlation, breached-password checks, WAF and incident response as **supplemental** controls, not replacements.
- Within-tenant lockout DoS is inherent; founder acceptance required.

## 15. Migration and compatibility
No identity data migration is required (users already tenant-scoped). This is a breaking login-contract change: existing clients omitting the company code must be upgraded; no email-only fallback. Proposed transition: reject missing codes with a stable request-validation error that does not disclose existence, publish the contract, require upgrades. Session/KI-013 migration is separate. Company-code/email schema changes are separate decisions.

## 16. Security guarantees and limitations
Guarantees (conditional, not validated): strict account-wide lockout per tenant identity; no cross-tenant lockout; uniform responses. Limitations: no test has been executed; timing equivalence is designed but unmeasured; within-tenant lockout DoS; company-code guessing; multiple passwords per person; distributed stuffing; `text` email normalization depends on every write path; the `slug`/`company_code` and `citext`/`text` conflicts remain.

## 17. Unresolved founder decisions
Founder-approved inputs (2026-12-19): mandatory company code, immutable stored company code with input-only aliases, and the functional unique email index.
Still unresolved: formal approval/registration of this amendment text; transition policy for existing clients; forgot-password requiring the code; employee transfer semantics; implementation authorization. The lockout interpretation, DoS handling, session retention, and schema scope were approved by the founder on 2026-12-19 and are recorded in [[SYS001-FOUNDER-DECISION-RECONCILIATION]].

## 18. Acceptance criteria (proposed; none validated)
1. Same email in two tenants → independent identities, passwords, sessions, lockout.
2. Locking one tenant credential does not lock another.
3. Unknown tenant and unknown email → identical status/body/Retry-After with dummy Argon2.
4. Company-code resolution does not reveal membership.
5. Recovery for one tenant never reveals another.
6. Sessions cannot cross tenants; refresh rotation is tenant-bound.
7. Concurrent attempts cannot exceed the account-wide cap.
8. No email-only fallback.
Each needs executed evidence before being marked satisfied.

## Related documents
[[DECISION-REGISTER]], [[AUTHENTICATION-ARCHITECTURE]], [[DATABASE-DESIGN]], [[API-CONTRACT]], [[ADR-004-sys-security-parameters]], [[TASK-SYS-001]], [[SYS001-OPTION-B-CONTRACT-CLOSURE]], [[SYS001-FOUNDER-DECISION-MATRIX]].
