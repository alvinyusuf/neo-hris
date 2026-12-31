---
id: ARCH-AUTH-001
type: system-design
status: proposed
owner: SA
created: 2026-12-17
updated: 2026-12-30
tags: [hris, architecture, authentication, session, security]
---

# Authentication and Session Architecture

> **Decision status:** The core approach is **approved** by the founder as D-008 ([[DECISION-REGISTER]]). The admin-assisted reset is **approved** as D-014 and refined by D-017. Login tenant resolution is approved as D-019 and the password policy as D-022. Remaining implementation parameters (token lifetimes, signing, Argon2id cost, cookie/CSRF details, refresh concurrency, inactive-account response, client-IP hashing) are recorded in [[ADR-004-sys-security-parameters]], whose defaults are now the founder-approved **MVP implementation baseline** (D-032). They remain configurable and are not a legal guarantee; an Argon2id benchmark before production and a production security review remain required.

## 1. Context and scope

Neora has two client families against one NestJS API: a Next.js web application and a Flutter employee self-service app. The API is multi-tenant and every request must eventually resolve a single authenticated principal carrying its tenant.

This document defines:

- how a user authenticates;
- how access and refresh tokens are issued, rotated, and revoked;
- how the principal is resolved on each request;
- how logout, session revocation, and admin-assisted password reset behave;
- the threat considerations and audit events for those flows.

Out of scope:

- authorization rules and permission names (see [[PERMISSION-MATRIX]]);
- tenant data filtering (see [[TENANT-ISOLATION-ARCHITECTURE]]);
- attendance/leave business rules (see [[SRS-ATTENDANCE]], [[SRS-LEAVE]]).

Multi-factor authentication and single sign-on are **not specified** in the approved MVP requirements. They are future/open topics, not MVP commitments.

## 2. Requirements and constraints

### 2.1 Approved requirements

| Source | Requirement |
|---|---|
| D-008 | Hybrid short-lived JWT access token plus rotating refresh token; refresh rotation with hashing and reuse detection; session revocation; secure `httpOnly` cookie for web; secure storage for Flutter; Argon2id password hashing. |
| D-014 | Admin-assisted password reset issues a temporary password and forces a password change at next login. |
| D-017 | The administrator supplies the temporary password. The server validates policy, stores only an Argon2id hash, revokes all sessions, sets `must_change_password = true`, returns HTTP `204`, and never returns or logs the plaintext. Email delivery is deferred. |
| D-019 | Login is `company_code` + `email` + `password`. The canonical company code is mandatory for Web, Mobile, and API (D-019 Amendment V4 approved 2026-12-20, D-049); the tenant is resolved from it and the email is never searched across tenants. Errors do not disclose tenant existence or membership. |
| D-022 | Password policy: minimum 12 characters, passphrases allowed, no mandatory composition rules, rate limiting, no forced periodic expiry. |
| D-005 | Authorization is permission-based; roles are collections of permissions. |
| D-009 | Tenant identity comes only from the authenticated principal, never from client input. |
| D-015 | Managers act on direct reports only; Company Admin has company-level administrative access. |
| D-011 | HTTPS is mandatory outside local development (GPS testing on physical devices requires it). |

### 2.2 Engineering constraints

- NestJS backend, PostgreSQL, Prisma; modular monolith ([[SYSTEM-ARCHITECTURE]]).
- No Redis/BullMQ in the MVP; session state must live in PostgreSQL.
- Web and mobile share the API contract; only token *storage* differs.
- Passwords, tokens, cookies, and precise personal data must never be logged ([[SECURITY-DESIGN]]).

### 2.3 Parameters

All AUTH-OQ items are resolved. Founder decisions are cited directly; the remaining implementation parameters in [[ADR-004-sys-security-parameters]] (AUTH-P-01 … AUTH-P-14) are the founder-approved **MVP implementation baseline** (D-032). They remain configurable and are not a legal guarantee; an Argon2id benchmark before production and a production security review remain required.

| ID | Resolution | Source |
|---|---|---|
| AUTH-OQ-01 | RESOLVED 2026-12-20 (D-049): login resolves the tenant from the canonical `company_code`; email-only resolution and cross-tenant search are prohibited. Unknown code/email returns the generic credential error. | D-019 |
| AUTH-OQ-02 | Access token 15 min; refresh token 7 days sliding; absolute session 30 days. | ADR-004 AUTH-P-01..03 |
| AUTH-OQ-03 | HS256 with a 256-bit secret, `kid`, active + previous key, 90-day rotation, secret from environment/secret manager. | ADR-004 AUTH-P-04 |
| AUTH-OQ-04 | Minimum 12 characters, passphrases allowed, no mandatory composition, rate limiting, no periodic expiry. | D-022 (thresholds: ADR-004 AUTH-P-11) |
| AUTH-OQ-05 | Argon2id `m=19456` KiB, `t=2`, `p=1`, salt 16 B, hash 32 B; benchmark and tune upward. | ADR-004 AUTH-P-05 |
| AUTH-OQ-06 | Refresh token 256-bit random; SHA-256 at rest; constant-time comparison. | ADR-004 AUTH-P-06 |
| AUTH-OQ-07 | Cookie `HttpOnly; Secure; SameSite=Lax; Path=/auth`, no `Domain`; CSRF Origin/Referer validation plus double-submit token. | ADR-004 AUTH-P-07, AUTH-P-08 |
| AUTH-OQ-08 | Web: cookie only. Mobile: JSON body plus platform secure storage. | ADR-004 AUTH-P-09 |
| AUTH-OQ-09 | The administrator supplies the temporary password; it is never returned or logged; delivery is out of band (email deferred). | D-017 |
| AUTH-OQ-10 | Client single-flight; server 30-second grace returns the successor; reuse outside the grace window revokes the family. | ADR-004 AUTH-P-10 |
| AUTH-OQ-11 | Valid credentials + disabled user/tenant → `403 AUTH_ACCOUNT_DISABLED`; invalid credentials → generic `401 AUTH_INVALID_CREDENTIALS`; rate-limit lockout → `429 AUTH_RATE_LIMITED`. | ADR-004 AUTH-P-12 |

Clock-skew leeway is a small implementation constant (seconds), not a security parameter; it must never disable expiry checks. Retention of expired/revoked session rows for audit remains open.

## 3. Component/module boundaries

All authentication concerns belong to the backend `SYS` module (identity, users, roles, tenant configuration) described in [[SYSTEM-ARCHITECTURE]].

| Component | Responsibility | Boundary |
|---|---|---|
| `AuthController` | Login, refresh, logout, change-password, admin reset endpoints. | HTTP only; no business rules. |
| `AuthService` | Credential verification orchestration, session creation/revocation, forced password change. | SYS domain. |
| `PasswordService` | Argon2id hashing/verification; dummy verification for unknown users. | SYS infrastructure. |
| `TokenService` | Access JWT signing/verification; refresh token generation, hashing, rotation, reuse detection. | SYS infrastructure. |
| `SessionRepository` | Persistence of sessions and refresh-token families in PostgreSQL. | SYS persistence. |
| `PrincipalResolver` / `AuthGuard` | Verify access token, load session/user, build the principal, populate request context. | Cross-cutting; consumed by all modules. |
| `PermissionsGuard` | Coarse route permission check against the resolved permission set. | Cross-cutting; object scoping stays in services ([[PERMISSION-MATRIX]]). |
| `AuditService` | Write security-relevant events without secrets. | Cross-cutting. |
| Web auth client (Next.js) | Hold access token in memory, call refresh, never persist refresh token in JS-readable storage. | `fe` |
| Mobile auth client (Flutter) | Store refresh token in platform secure storage, hold access token in memory. | `mobile-engineer` |

## 4. Runtime flow

### 4.1 Token model

| Property | Access token | Refresh token |
|---|---|---|
| Format | Signed JWT | Opaque high-entropy random value (e.g., 256-bit) |
| Lifetime | 15 minutes (AUTH-P-01) | 7 days sliding, bounded by a 30-day absolute session persisted as the immutable family anchor `sessions.absolute_expires_at` (AUTH-P-02/03) |
| Storage (web) | In memory (JS variable) | `HttpOnly; Secure; SameSite=Lax; Path=/auth` cookie, no `Domain` (AUTH-P-07) |
| Storage (mobile) | In memory | Platform secure storage: Keychain `afterFirstUnlockThisDeviceOnly` / Keystore-backed encrypted storage (AUTH-P-09) |
| Stored server-side | No (verified statelessly, then session-checked) | Yes, hashed only |
| Revocable | Effectively, via session check | Yes, per token and per session/family |
| Rotated | On each refresh (new access token) | On every successful refresh |

**Claims are minimal.** The access token carries only:

- `sub` — user id;
- `tid` — tenant id;
- `sid` — refresh-token family id (stable across refresh rotation), matching `sessions.family_id`;
- `iat`, `exp`, `jti` (and issuer/audience if configured).

It **must not** carry the authoritative permission list or other mutable profile data. Role and permissions are re-resolved server-side on every request from the session/user state, so a revoked role or disabled user takes effect without waiting for token expiry. Whether a coarse `role` claim is also included is an implementation choice; it can never be the sole authorization source.

### 4.2 Principal resolution (every protected request)

1. Extract `Authorization: Bearer <access token>`.
2. Verify signature, algorithm (pinned), issuer, audience, and expiry with small leeway.
3. Load the session family by `sid`; reject if no active row exists (missing, expired, or revoked).
4. Load the user; reject if inactive or soft-deleted; load tenant; reject if inactive.
5. Compare token `tid` and `sub` with the session/user tenant and owner. A mismatch is a security event: revoke the session and reject.
6. Resolve the role and its permission set (permission-based per D-005).
7. Build the principal and store it in the request-scoped `AsyncLocalStorage` context:

```ts
interface Principal {
  userId: string;
  tenantId: string;      // authoritative, from session/user only
  role: string;
  permissions: string[];
  sessionId: string;
  employeeId?: string;   // resolved server-side when object scoping needs it
  requestId: string;
}
```

8. Downstream modules read the principal from context. No controller may accept `tenantId` from body, query, or header (D-009).

### 4.3 Login

```mermaid
sequenceDiagram
    autonumber
    participant C as Web/Mobile client
    participant A as Auth API (NestJS)
    participant P as PasswordService
    participant S as Session/Token service
    participant D as PostgreSQL

    C->>A: POST /auth/login {company_code, email, password}
    A->>D: Resolve tenant by company_code, then user by normalized email within it
    alt Unknown company_code, unknown email, or wrong password
        A->>P: Verify against dummy hash (timing equalization)
        A-->>C: 401 AUTH_INVALID_CREDENTIALS (generic; no tenant disclosure)
        A->>D: Audit login.failed
    else User found
        A->>P: Verify Argon2id hash
        alt Invalid password
            A-->>C: 401 AUTH_INVALID_CREDENTIALS
            A->>D: Audit login.failed
        else Password valid
            alt User or tenant inactive/disabled
                A->>D: Audit login.disabled
                A-->>C: 403 AUTH_ACCOUNT_DISABLED
            else Active
                A->>S: Create session (tenant, user)
                A->>S: Issue refresh token (hash stored, family created)
                A->>S: Sign short-lived access JWT (sub, tid, sid)
                A->>D: Persist session + refresh hash; audit login.succeeded
                alt must_change_password = true (D-014)
                    A-->>C: 200 { restricted access, must_change_password: true }
                else Normal
                    A-->>C: 200 { accessToken, expiresIn } + Set-Cookie(refresh) for web
                end
            end
        end
    end
```

Notes:

- Credential errors are deliberately generic to reduce account enumeration. The password is verified **before** any account-status check, so a disabled account is only distinguishable with valid credentials (`403 AUTH_ACCOUNT_DISABLED`, AUTH-P-12). A rate-limited/locked attempt returns `429 AUTH_RATE_LIMITED`.
- Tenant resolution is server-side from the canonical `company_code` (D-019 as amended by V4, D-049): the tenant is resolved first, then the user by normalized email within that tenant only. Email-only resolution and cross-tenant email search are prohibited. Unknown code, unknown email, or wrong password all return the same generic `AUTH_INVALID_CREDENTIALS` and never reveal tenant existence or membership. Missing code returns `400 COMPANY_CODE_REQUIRED`; malformed company code returns `400 BAD_REQUEST`; malformed email returns `422 VALIDATION_FAILED`.
- Login creates a **new** session (no fixation of pre-login state).
- When `must_change_password` is set, the client may only call change-password and logout; the restricted token has the shortest feasible lifetime *(open)*.

### 4.4 Refresh and rotation

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant A as Auth API
    participant S as Token service
    participant D as PostgreSQL

    C->>A: POST /auth/refresh (cookie on web / body on mobile)
    A->>S: Hash presented token, look up refresh row
    A->>D: Lock tenant then user, and reread current session state
    alt Invalid, expired, revoked, or inactive
        A-->>C: 401 with canonical auth code
    else Valid predecessor reused outside grace
        A->>D: Revoke affected family and commit
        A-->>C: 401 AUTH_TOKEN_REUSED
    else Eligible predecessor within grace
        A->>D: Read committed immediate successor and its key version
        alt Required derivation key unavailable
            A-->>C: 503 AUTH_REFRESH_UNAVAILABLE
        else Legacy successor or confirmed integrity mismatch
            A->>D: Revoke affected family and commit
            A-->>C: 401 AUTH_SESSION_REVOKED
        else Reconstruction verified
            A-->>C: 200 access token and same successor credential
        end
    else Eligible unrotated credential
        A->>S: Derive immediate successor and sign access token
        A->>D: Commit successor hash, key version and predecessor transition
        A-->>C: 200 access token and successor credential
    end
```

Reuse detection treats presentation outside the grace window as a theft signal and revokes the affected family.

Concurrency (AUTH-P-10): clients serialize refreshes (single-flight). If a retry presents a token that was already rotated **within 30 seconds**, the server returns the existing successor rather than treating it as theft; a presentation **outside** that window is reuse and revokes the family. The grace window does not extend the token's own expiry. `sid` in the access token is the refresh-token **family id** (`sessions.family_id`), which stays stable across rotation; individual rotated rows are chained by `sessions.replaced_by_session_id`.

#### Successor derivation and recovery

D-057 approves deterministic recovery of the immediate successor under AUTH-P-10. Login credentials remain random 32-byte values. Before deriving a successor, require canonical unpadded base64url for the 32-byte presented credential and match the SHA-256 hash of that canonical wire representation to the predecessor.

The HMAC-SHA-256 input is the ASCII label `neoprism.hr.refresh.successor.v1`, one NUL byte, the key version as a 32-bit big-endian integer, and the canonical binary UUIDs for tenant, user, family, predecessor row and immediate successor row, in that order, followed by the 32 credential bytes. Encode the 32-byte result as unpadded base64url. The dedicated versioned key is selected from the successor row on recovery.

Under the tenant → user → session transaction order, recheck current account, tenant, family, revocation and expiry. First rotation commits the predecessor's rotation timestamp and successor pointer together with the successor hash, key version and bounded expiry. Wait for commit before returning credentials. A concurrent request or later retry inside grace reads the committed immediate successor, reconstructs its credential and compares the SHA-256 hash of its canonical wire representation to the stored hash in constant time. The PostgreSQL clock supplies the grace and expiry checks across instances. Eligible recovery writes no session row or timestamp and preserves the family tip. An already-rotated immediate successor may be returned while it remains eligible and the family has a live eligible tip. Outside grace, reuse revokes that family.

**Key configuration and rotation.** `AUTH_REFRESH_SUCCESSOR_KEYS` is a JSON array of `[version, base64Key]` pairs. Each version is a positive signed 32-bit integer and each key is a canonical padded base64 encoding of 32 bytes. `AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION` selects a configured version using its canonical decimal representation. Startup rejects missing or invalid configuration, duplicate versions or key material, and recognized reuse of other authentication secrets. Use independently generated keys backed by secret management and independent synthetic keys in tests. Install new keys on every reader before activating writes with the new version. Keep a previous key until all grace windows referencing it and the deployment and clock-skew margins have elapsed.

**Legacy and invalid state.** Drain old writers and their grace windows during rollout. An unrotated legacy token can rotate into the new format. A retry referencing a legacy successor without derivation metadata requires reauthentication of that family. Legacy recovery failure and confirmed integrity failure revoke only the affected family. Audit records use fixed reason codes `legacy_successor` or `refresh_integrity_mismatch` without credential material. Temporary key unavailability uses `503 AUTH_REFRESH_UNAVAILABLE` and leaves credential storage and family state intact. Clients preserve authentication state on this transient response and avoid automatic refresh loops. See [[API-CONTRACT]] for error mappings. The rollout adds one nullable positive version column with no credential backfill. Avoid rollback to a writer that can create a second successor.

**Transport ordering.** The Web successor uses the existing HttpOnly cookie and CSRF defenses. The refresh cookie expiry is the committed successor expiry. Mobile and API responses return the same successor in JSON. A late Web response can replace a newer cookie with an older immediate successor. Inside that credential's own grace window, a subsequent eligible refresh recovers its immediate successor. Outside grace, reuse revokes the affected family and the user must sign in again. Grace and revocation checks apply to every refresh, including retries from another instance or after restart.

**Absolute session anchor and grace (H-1).** Each family has one `absolute_expires_at` (login time + 30 days, AUTH-P-03). It is immutable for the family and copied unchanged to every successor row; it is never recomputed from retained rows. Refresh is refused once `absolute_expires_at` has passed, regardless of how much sliding `expires_at` remains. `rotated_at` is set on the predecessor when it is rotated and bounds the 30-second concurrent-refresh grace (AUTH-P-10): a retry within the grace is served from the successor, and a replay after it is reuse.

Transport (AUTH-P-07/09): web clients present the refresh token only through the `Path=/auth` cookie and receive the rotated successor only through `Set-Cookie`; mobile clients send `refresh_token` in the JSON body and receive the rotated successor as `refresh_token` in the JSON response. OpenAPI models this as cookie **or** body. Refresh tokens, cookies, and their hashes are never logged, echoed in errors, or written to the audit trail.

### 4.5 Logout and revocation

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant A as Auth API
    participant D as PostgreSQL

    C->>A: POST /auth/logout (access token + refresh cookie)
    A->>D: Revoke session and refresh family (reason: logout)
    A->>D: Audit logout
    A-->>C: 204 + clear refresh cookie
    Note over C: Client discards in-memory access token and secure-storage refresh token
```

Revocation sources:

| Trigger | Scope | Reason code |
|---|---|---|
| User logout | Current session | `logout` |
| Logout all devices *(endpoint optional)* | All sessions of user | `logout_all` |
| Self-service password change (D-034) | All other active session families of the user; the current authenticated family is preserved | `password_changed` |
| Admin password reset (D-014) | All sessions of target user | `admin_reset` |
| Account/tenant deactivated | All sessions | `account_disabled` |
| Refresh reuse detected | Token family/session | `reuse_detected` |
| Tenant/owner mismatch | Session | `principal_mismatch` |
| Admin revoke *(if exposed)* | Target session(s) | `admin_revoke` |

Because every request checks the session row, revocation is effective immediately even though the access JWT is stateless and not yet expired.

**Password-change scope (D-034, approved 2026-12-18).** On a successful self-service password change, revoke every **other** active session family of the user and preserve the current authenticated family; the current session remains usable. Other devices' refresh tokens fail with `401 AUTH_SESSION_REVOKED`. Admin-assisted reset remains all-sessions (D-014, D-017). Both paths audit `auth.password.changed` and the session revocations with counts and reason codes only — never passwords, tokens, or secrets.

**Bulk-revocation predicate (L-8, D-034).** The revocation is one tenant-scoped write: `WHERE tenant_id = :currentTenantId AND user_id = :currentUserId AND family_id <> :currentFamilyId AND revoked_at IS NULL`, setting `revoked_at = now()` and the reason `password_changed`. It never touches another tenant and never the current family. The audited `revokedFamilyCount` is the number of **distinct** `family_id` values affected, not the number of rows (a family has several rotated rows).

**Absolute session expiry code.** When a refresh is refused because `absolute_expires_at` has passed, the response is `401 AUTH_SESSION_REVOKED` (the canonical registry code in [[API-CONTRACT]] §7). `AUTH_SESSION_EXPIRED` is not a registry code and must not be used.

### 4.6 Admin-assisted password reset (D-014)

```mermaid
sequenceDiagram
    autonumber
    participant Admin as Company Admin (web)
    participant A as Auth API
    participant D as PostgreSQL
    participant U as Target user

    Admin->>A: POST /users/{userId}/password-reset (user:manage) {temporary_password, reason?}
    A->>A: Validate temporary_password against policy (D-022)
    alt Policy rejected
        A-->>Admin: 400 AUTH_PASSWORD_POLICY (no password echoed)
    else Policy accepted
        A->>D: Authorize admin, tenant check, target in tenant
        A->>D: Store Argon2id hash, must_change_password = true
        A->>D: Revoke all target sessions; audit password.reset.requested
        A-->>Admin: 204 No Content (no body, never the password)
        Admin->>U: Deliver temporary password out-of-band (email deferred)
        U->>A: POST /auth/login {company_code, email, password}
        A->>D: Credentials valid; must_change_password = true
        A-->>U: 200 { must_change_password: true, restricted access }
        U->>A: POST /auth/change-password {current_password, new_password}
        A->>D: Verify current, validate policy, store new Argon2id hash
        A->>D: Clear must_change_password; revoke other sessions; audit password.changed
        A-->>U: 204 (forced-change restriction cleared; current session remains usable)
    end
```

Only roles holding `user:manage` may trigger a reset; in the MVP matrix that is Company Admin ([[PERMISSION-MATRIX]]). HR Admin does not hold `user:manage` unless the matrix changes.

**Forced-change completion (L-6, D-034).** A successful forced password change returns `204`, clears `must_change_password`, and keeps the current authenticated session family usable; a fresh login is **not** required. The restricted access token is discarded and the client refreshes within the same family to obtain a normal access token. Other families are revoked as described above; the current family is preserved.

The temporary password is supplied by the administrator in the request body. The server validates it, stores only its Argon2id hash, and returns `204 No Content` with no body. It must never be returned in a response, written to logs, or stored in the audit trail; the audit event records only the acting admin, target user, tenant, and optional reason. Delivery is out of band because email infrastructure is deferred.

**Password-policy error mapping (AMB-02, final):** a password-policy violation (too short, weak, same as the old password, and similar) is always `400 AUTH_PASSWORD_POLICY` — never `422`. `422 VALIDATION_FAILED` is reserved for non-policy request validation: missing or unknown fields, wrong type, or a confirmation mismatch. This applies to change-password, admin password-reset, and account provisioning; the approved policy itself is D-022 and is unchanged.

## 5. Data flow

Session state is server-side in PostgreSQL. The session schema is documented in the `sessions` table in [[DATABASE-DESIGN]] §4.3: one row per refresh token, with `tenant_id`, `user_id`, `refresh_token_hash`, `refresh_derivation_key_version`, `family_id`, `replaced_by_session_id`, `expires_at`, `absolute_expires_at`, `rotated_at`, `revoked_at`, `ip_hash`, `user_agent`, and `created_at`. `ip_hash` is a keyed HMAC-SHA-256 of the client IP using a server-held secret; the raw IP is never stored (D-033, AUTH-P-13).

Semantics this architecture assumes:

- A login creates the first row of a new rotation family (`family_id`) and sets `absolute_expires_at = now() + 30 days`.
- The first successful rotation sets `rotated_at` and `replaced_by_session_id` and inserts exactly one successor with the same `absolute_expires_at`. Eligible grace retries recover that successor.
- Reusing a predecessor outside grace revokes every row in that family. Revoked credentials are rejected.
- The access-token `sid` identifies the refresh-token **family** (`sessions.family_id`, stable across rotation), so the per-request revocation check is a simple lookup. A row id is never used as `sid`; rotated rows are chained by `replaced_by_session_id`.
- Logout revokes the family. Self-service password change revokes all **other** families but preserves the current one (D-034); admin reset revokes all families of the target user.
- Only the hash is stored; the raw refresh token never touches the database or logs.

Indexes, unique constraints, and referential actions are recorded in [[DATABASE-DESIGN]]. Retention of expired/revoked rows for audit is **open**, but constrained: at least one anchor-bearing row per family must be retained until `absolute_expires_at`, so cleanup can never erase the 30-day cap. D-057 approves additive successor key-version metadata as documented in [[DATABASE-DESIGN]] §4.3.

Cross-document assumption: `sessions` rows are tenant-scoped and are accessed before authentication only through the narrowly-scoped auth repository described in [[TENANT-ISOLATION-ARCHITECTURE]] §4.3.

## 6. API interactions

Endpoint names, payloads, and error codes below are **proposed**; the final contract is owned by [[API-CONTRACT]] and the OpenAPI document.

| Method | Path | Purpose | Success | Proposed errors |
|---|---|---|---|---|
| POST | `/auth/login` | Authenticate, create session. | 200 access token (+ cookie/refresh body) | `COMPANY_CODE_REQUIRED`, `BAD_REQUEST`, `VALIDATION_FAILED`, `AUTH_INVALID_CREDENTIALS`, `AUTH_ACCOUNT_DISABLED`, `AUTH_PASSWORD_CHANGE_REQUIRED`, `AUTH_RATE_LIMITED` |
| POST | `/auth/refresh` | Rotate refresh token or recover the immediate successor, then issue access token. | 200 access token (+ successor) | `AUTH_UNAUTHENTICATED`, `AUTH_TOKEN_REUSED`, `AUTH_SESSION_REVOKED`, `AUTH_REFRESH_UNAVAILABLE` |
| POST | `/auth/logout` | Revoke current session. | 204 | `AUTH_UNAUTHENTICATED` |
| POST | `/auth/change-password` | Change own password (including forced change); other families revoked, current family preserved (D-034). | 204 | `AUTH_INVALID_CREDENTIALS`; `400 AUTH_PASSWORD_POLICY`; `422 VALIDATION_FAILED` (non-policy only) |
| POST | `/users/{userId}/password-reset` | Admin sets a temporary password (D-014, D-017). | 204 (no body) | `400 AUTH_PASSWORD_POLICY`; `AUTH_FORBIDDEN`; `NOT_FOUND` |
| GET | `/auth/me` | Resolve current principal/profile. | 200 | `AUTH_UNAUTHENTICATED` |

The canonical error-code registry lives in [[API-CONTRACT]] §7. This document references those codes and must not redefine them.

Contract rules:

- The web refresh token is set only through `Set-Cookie`; it never appears in a JSON response body.
- The mobile refresh token is returned in the JSON body and stored in secure storage.
- No endpoint accepts a client-supplied `tenant_id` (D-009).
- Error bodies use stable codes; messages do not reveal whether an account exists.

## 7. Failure handling

| Failure | Behavior |
|---|---|
| Unknown email or wrong password | Same generic 401 `AUTH_INVALID_CREDENTIALS`; dummy Argon2id verification; audit failure; rate-limit → `429 AUTH_RATE_LIMITED` (AUTH-P-11). |
| Inactive/disabled user or tenant | Checked **only after** the password verifies: `403 AUTH_ACCOUNT_DISABLED`; no tokens issued (AUTH-P-12). Never disclosed for a wrong password. |
| Rate-limited or temporarily locked | `429 AUTH_RATE_LIMITED` with `Retry-After`; 15-minute lockout after 10 failures; no permanent lock (AUTH-P-11). |
| Access token expired | 401 `AUTH_TOKEN_EXPIRED`; client performs one refresh and retries; no infinite retry loop. |
| Refresh token missing/expired | 401 `AUTH_UNAUTHENTICATED`; clear cookie; force login. |
| Refresh token revoked | 401 `AUTH_SESSION_REVOKED`; clear cookie; force login. |
| Refresh token reused | Revoke family + session; audit security event; 401 `AUTH_TOKEN_REUSED` and force login. |
| Session revoked (logout, admin reset, other-family password change, absolute expiry, admin) | Access token or refresh rejected with `401 AUTH_SESSION_REVOKED` because the session check fails. On self-service password change the current family is not revoked (D-034). |
| Absolute session cap reached | Refresh refused with `401 AUTH_SESSION_REVOKED` regardless of sliding expiry; family revoked; re-login required. `AUTH_SESSION_EXPIRED` is not used. |
| Concurrent refresh | Client single-flight; a rotated token replayed within 30 seconds returns the successor; outside the grace window it is reuse and revokes the family (AUTH-P-10). |
| Database unavailable | Fail closed (503); never skip authentication or tenant checks. |
| Clock skew | Small configured leeway (implementation constant); do not disable expiry checks. |
| Token `tid`/`sub` mismatch with session | Revoke session; audit `principal_mismatch`; 401. |
| Password fails the approved policy (change, reset, provisioning) | `400 AUTH_PASSWORD_POLICY`; never `422`; the password is not echoed. |
| Missing `company_code` on login/forgot-password | `400 COMPANY_CODE_REQUIRED`; no tenant lookup. |
| Malformed `company_code` | `400 BAD_REQUEST`; no tenant lookup. |
| Malformed `email` on login | `422 VALIDATION_FAILED`; no tenant or account disclosure. |
| Non-policy request validation (missing/unknown field, wrong type, confirmation mismatch) | `422 VALIDATION_FAILED` with field detail. |
| Change-password attempted while not in forced state | Treated as a normal self-service change if allowed; otherwise 409 *(open)*. |
| Protected endpoint while `must_change_password` | 403 `AUTH_PASSWORD_CHANGE_REQUIRED`; only change-password and logout are allowed. |
| Cookie absent on web refresh | 401; do not fall back to a header or body token on web. |

## 8. Security and tenant isolation

### 8.1 Web cookie and CSRF

- Refresh cookie attributes (AUTH-P-07): `HttpOnly`, `Secure` (relaxed only for localhost development), `SameSite=Lax`, `Path=/auth` (covers refresh and logout), and no `Domain` (host-only). Login uses `Max-Age` equal to the refresh TTL. Refresh uses `Expires` equal to the committed successor expiry so a late response or a grace retry cannot extend its cookie lifetime.
- Normal API calls use `Authorization: Bearer`, which is not sent automatically by browsers and is therefore not CSRF-susceptible.
- The refresh/logout endpoints *are* cookie-driven and require CSRF defense (AUTH-P-08): Origin/Referer validation **plus** a double-submit `X-CSRF-Token` header. SameSite=Lax alone is not treated as sufficient. Mobile body-token clients do not send the header.
- Access tokens stay in memory, never `localStorage`/`sessionStorage`.

### 8.2 Mobile

- Refresh token in platform secure storage (AUTH-P-09): Keychain `afterFirstUnlockThisDeviceOnly` on iOS, Keystore-backed encrypted storage on Android; access token in memory.
- No cookie handling on mobile; the refresh token travels in the JSON body.
- Device compromise is a residual risk; reuse detection and the 15-minute access lifetime limit impact.

### 8.3 Password and credential handling

- Argon2id for all password and temporary-password hashes (D-008). Baseline parameters (AUTH-P-05): `m=19456` KiB, `t=2`, `p=1`, salt 16 B, hash 32 B; benchmark on target hardware and tune upward.
- Password policy (D-022): minimum 12 characters; passphrases allowed; no mandatory composition rules; authentication rate limiting; no forced periodic expiry. Forced change applies only after an admin reset.
- Temporary passwords are single-use in effect: `must_change_password` forces replacement; all prior sessions are revoked. They are never returned or logged (D-017).
- Credentials are compared with constant-time verification where applicable.

### 8.4 Token and JWT hardening

- Pin the accepted algorithm (HS256, AUTH-P-04); reject `none` and algorithm substitution.
- Validate signature, `exp`, `iss`, `aud`; keep keys out of source control. Sign with the active key, publish `kid`, and accept the previous key during the 90-day rotation overlap.
- Never log tokens, cookies, password hashes, or raw credentials; redact `Authorization` and `Cookie` headers.
- Refresh token lookup uses a constant-time comparison or a unique hash lookup (SHA-256 at rest, AUTH-P-06).

### 8.5 Tenant isolation

- The principal's tenant is derived from the session/user, not from the request (D-009).
- The access token `tid` is a convenience claim that must match the server-side session/user tenant; it is never authoritative by itself.
- A client-supplied tenant value in body, query, or header is rejected with `400 TENANT_CONTEXT_FORBIDDEN` (see [[TENANT-ISOLATION-ARCHITECTURE]]).

### 8.6 Threat summary

| Threat | Mitigation | Residual risk |
|---|---|---|
| Stolen access token | Short TTL; session revocation; no refresh capability | Theft within TTL (XSS/device). |
| Stolen refresh token | Hash at rest; rotation; reuse detection; revocation | Attacker may win the race before reuse is detected. |
| XSS on web | Access token only in memory; `httpOnly` refresh cookie; CSP *(open)* | XSS can act as the user while the page is open. |
| CSRF on refresh | `SameSite=Lax` + Origin/Referer validation + double-submit token (AUTH-P-08) | Misconfiguration. |
| Refresh replay | Family revocation on reuse; 30-second grace for retries (AUTH-P-10) | Theft inside the grace window. |
| Credential brute force | Argon2id cost; rate limiting; generic errors | Thresholds open. |
| Account enumeration | Generic errors; dummy hash | Timing or lockout differences. |
| JWT confusion | Pinned algorithm/claims | Key compromise. |
| Tenant confusion | Principal-only tenant; session/tenant comparison | Bugs in downstream scoping (see tenant doc). |
| Token leakage via logs | Redaction policy; audit without secrets | Operator misconfiguration. |

## 9. Observability

Audit events (names proposed) must never contain passwords, tokens, hashes, or precise location:

| Event | Actor | Minimum safe fields |
|---|---|---|
| `auth.login.succeeded` | user | userId, tenantId, sessionId, requestId |
| `auth.login.failed` | anonymous/user | email hash (or userId if known), requestId, reason category |
| `auth.token.refreshed` | user | userId, tenantId, sessionId |
| `auth.token.reuse_detected` | user | userId, tenantId, sessionId, familyId |
| `auth.session.revoked` | user/admin/system | familyId, userId, tenantId, reason, requestId |
| `auth.logout` | user | sessionId |
| `auth.password.reset_requested` | admin | adminId, targetUserId, tenantId |
| `auth.password.changed` | user | userId, tenantId, forced (bool), revokedFamilyCount (integer, excludes the current family), reason (`password_changed`) |
| `auth.authorization.denied` | user | userId, tenantId, permission/route, requestId |

For D-034, one `auth.session.revoked` event is emitted per revoked family (with `reason = password_changed`), and `auth.password.changed` carries the aggregate `revokedFamilyCount`. This is what TC-AUTH-052 inspects: the change and the revocation count/reason are recorded with actor and tenant, and no password, token, hash, cookie, or secret appears.

Operational metrics (names proposed): login failure rate, refresh reuse count, active/revoked session counts, rate-limit hits, 401/403 rate by endpoint. Alerting thresholds are **open**.

## 10. Alternatives and trade-offs

| Option | Description | Pros | Cons | Verdict |
|---|---|---|---|---|
| A. Stateless JWT only | Long-lived access JWT, no refresh/session table. | Simple, no DB on request. | No real revocation; theft persists until expiry. | Rejected (violates D-008 revocation). |
| B. Opaque server sessions only | Random session token checked in DB per request. | Simple revocation. | DB lookup on every request; no short-lived access distinction. | Viable, but not the approved model. |
| C. Hybrid JWT access + rotating refresh | Chosen by D-008. | Short exposure, revocable sessions, rotation theft detection, works for web and mobile. | More moving parts; concurrency issues; needs session storage. | **Approved (D-008)**. |
| D. Refresh token in web `localStorage` | Common SPA pattern. | Easy. | XSS can exfiltrate long-lived token. | Rejected. |

## 11. Rollout/migration

There is no application code yet ([[CURRENT-STATE]]). When implementation is approved, the expected order is:

1. Add session/refresh schema to [[DATABASE-DESIGN]] and a Prisma migration.
2. Implement SYS `PasswordService`, `TokenService`, session repository.
3. Implement login/refresh/logout/change-password and principal resolution.
4. Integrate the web client (in-memory access, cookie refresh) and the Flutter client (secure storage).
5. Add negative and rotation/reuse tests before exposing other modules.

No data migration is required for a greenfield database. Parameter values are recorded in [[ADR-004-sys-security-parameters]]; Argon2id must still be benchmarked on target hardware before implementation is considered done.

## 12. Related documents

- [[SECURITY-DESIGN]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[ADR-001-authentication-and-session]]
- [[ADR-002-tenant-isolation]]
- [[PERMISSION-MATRIX]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[SYSTEM-ARCHITECTURE]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[DECISION-REGISTER]]
- [[HRIS-MVP-demo]]
- [[TEST-STRATEGY]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-17 | Initial authentication/session architecture from D-008, D-014, D-009, D-005. Core approach approved; parameters marked open. | SA |
| 2026-12-17 | Reconciled with D-017 (admin-supplied temporary password, 204, no secret returned), D-019 (email + optional company_code tenant resolution), D-022 (password policy); aligned error codes to the API-CONTRACT registry. | SA |
| 2026-12-18 | Applied [[ADR-004-sys-security-parameters]] (token TTLs, HS256/`kid` rotation, Argon2id baseline, refresh hashing, cookie/CSRF, mobile storage, 30-second refresh grace, rate limits) and resolved AUTH-OQ-11: valid credentials + disabled → `403 AUTH_ACCOUNT_DISABLED`, invalid credentials → generic `401`, lockout → `429`. Aligned §2.3, §4.1, §4.3, §4.4, §7, §8. | SA |
| 2026-12-18 | Review fixes: documented web-cookie vs mobile-body refresh transport and the rotated successor returned to mobile (H-1), named the `X-CSRF-Token` double-submit header, and replaced `passwordChangeRequired` with `must_change_password` (L-5). | SA |
| 2026-12-18 | Reconciled with D-032/D-033: ADR-004 defaults described as the founder-approved MVP baseline (configurable, not a legal guarantee; Argon2id benchmark and production security review required), and `sessions.ip_address` replaced by keyed HMAC-SHA-256 `ip_hash` with no raw IP storage. | SA |
| 2026-12-18 | Contract reconciliation: AMB-02 finalized (`AUTH_PASSWORD_POLICY` = `400`; `422 VALIDATION_FAILED` only for non-policy validation) in §4.6, §6, and §7; AMB-04 finalized (`sid` = refresh-token family id matching `sessions.family_id`, rows chained by `replaced_by_session_id`) in §4.1, §4.4, and §5. | SA |
| 2026-12-18 | H-1 contract fix: the 30-day cap is persisted as the immutable family anchor `sessions.absolute_expires_at` (copied to every successor, enforced regardless of sliding expiry) with `sessions.rotated_at` bounding the 30-second grace. Row retention stays open but must preserve an anchor-bearing row. The Prisma change is TASK-SYS-001 implementation. | SA |
| 2026-12-18 | D-034 finalized: self-service password change revokes all other active session families and preserves the current one (admin reset stays all-sessions); other devices receive `401 AUTH_SESSION_REVOKED`. Audited with counts/reasons only. Confirmed `AUTH_SESSION_REVOKED` as the absolute-expiry code; `AUTH_SESSION_EXPIRED` is not registered. | SA |
| 2026-12-18 | Governance cleanup L-2/L-6/L-7/L-8: parameter range extended to `AUTH-P-14`; forced-change completion clarified as `204`, restriction cleared, current session usable (refresh in family, no re-login); audit records `revokedFamilyCount`/reason plus one `auth.session.revoked` per family; bulk-revocation predicate documented as tenant-scoped, excluding the current family, only `revoked_at IS NULL`. | SA |
| 2026-12-20 | D-049: login documented as `company_code` + `email` + `password` with the canonical code mandatory for Web/Mobile/API; tenant resolution never searches across tenants; added `400 COMPANY_CODE_REQUIRED`/`400 BAD_REQUEST` and `422 VALIDATION_FAILED` login mappings. | orchestrator |
| 2026-12-29 | Documented D-057 successor derivation, key rotation, temporary unavailability, legacy rollout and transport ordering. | SA |
| 2026-12-30 | Updated product display name under D-059. | orchestrator |
