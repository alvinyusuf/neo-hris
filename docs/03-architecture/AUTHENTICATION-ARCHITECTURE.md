---
id: ARCH-AUTH-001
type: system-design
status: proposed
owner: SA
created: 2026-12-17
updated: 2026-12-17
tags: [hris, architecture, authentication, session, security]
---

# Authentication and Session Architecture

> **Decision status:** The core approach is **approved** by the founder as D-008 ([[DECISION-REGISTER]]). The admin-assisted reset is **approved** as D-014 and refined by D-017. Login tenant resolution is approved as D-019 and the password policy as D-022. Remaining parameters (token lifetimes, signing, Argon2id cost, cookie/CSRF details, refresh concurrency) are **open** and marked as such; they must not be treated as implementation contracts until decided.

## 1. Context and scope

Neoprism HRIS has two client families against one NestJS API: a Next.js web application and a Flutter employee self-service app. The API is multi-tenant and every request must eventually resolve a single authenticated principal carrying its tenant.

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
| D-019 | Login is `email` + `password` with an optional `company_code`. The company code is optional when the email maps to exactly one tenant and required by hosted clients when it maps to several; ambiguous resolution returns the generic credential error without disclosing tenant existence or membership. |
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

**Open (not decided):**

| ID | Open item | Impact |
|---|---|---|
| AUTH-OQ-02 | Access token TTL, refresh token TTL, absolute session lifetime, clock-skew leeway. | Security/usability balance. |
| AUTH-OQ-03 | Signing algorithm and key management for the access JWT (e.g., HMAC vs asymmetric, rotation). | Deployment and verification model. |
| AUTH-OQ-05 | Argon2id cost parameters. | Hashing cost benchmark-dependent. |
| AUTH-OQ-06 | Refresh token hash function (a fast hash such as SHA-256/HMAC is sufficient for high-entropy random tokens; Argon2id is for passwords). | Storage and verification cost. |
| AUTH-OQ-07 | CSRF protection for the refresh cookie endpoint (SameSite policy plus double-submit token or required custom header). | Web security. |
| AUTH-OQ-08 | How the API distinguishes web (cookie) from mobile (JSON body) refresh-token delivery. | API contract shape. |
| AUTH-OQ-10 | Concurrent refresh handling (strict rotation can produce false reuse detection on retries; a short grace window or per-session serialization may be needed). | Mobile reliability vs reuse detection. |
| AUTH-OQ-11 | Whether a locked/disabled account returns a distinct error or the generic credential error. | Enumeration resistance vs UX. |

**Resolved by founder decision:**

| ID | Resolution | Decision |
|---|---|---|
| AUTH-OQ-01 | Login resolves the tenant server-side from `email` plus an optional `company_code`; ambiguous matches return the generic credential error. | D-019 |
| AUTH-OQ-04 | Minimum 12 characters, passphrases allowed, no mandatory composition, rate limiting, no periodic expiry. | D-022 |
| AUTH-OQ-09 | The administrator supplies the temporary password; it is never returned or logged; delivery is out of band (email deferred). | D-017 |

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
| Lifetime | Short *(AUTH-OQ-02)* | Longer *(AUTH-OQ-02)* |
| Storage (web) | In memory (JS variable) | `httpOnly; Secure; SameSite` cookie |
| Storage (mobile) | In memory | Platform secure storage (Keychain/Keystore via Flutter plugin) |
| Stored server-side | No (verified statelessly, then session-checked) | Yes, hashed only |
| Revocable | Effectively, via session check | Yes, per token and per session/family |
| Rotated | On each refresh (new access token) | On every successful refresh |

**Claims are minimal.** The access token carries only:

- `sub` — user id;
- `tid` — tenant id;
- `sid` — session family id (stable across refresh rotation);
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

    C->>A: POST /auth/login {email, password, company_code?}
    A->>D: Resolve user by email (+ company_code when supplied) → tenant
    alt No match, or email matches multiple tenants without company_code
        A->>P: Verify against dummy hash (timing equalization)
        A-->>C: 401 AUTH_INVALID_CREDENTIALS (generic; no tenant disclosure)
        A->>D: Audit login.failed
    else User found
        A->>P: Verify Argon2id hash
        alt Invalid password or inactive user/tenant
            A-->>C: 401 AUTH_INVALID_CREDENTIALS
            A->>D: Audit login.failed
        else Valid credentials
            A->>S: Create session (tenant, user)
            A->>S: Issue refresh token (hash stored, family created)
            A->>S: Sign short-lived access JWT (sub, tid, sid)
            A->>D: Persist session + refresh hash; audit login.succeeded
            alt must_change_password = true (D-014)
                A-->>C: 200 { restricted access, passwordChangeRequired: true }
            else Normal
                A-->>C: 200 { accessToken, expiresIn } + Set-Cookie(refresh) for web
            end
        end
    end
```

Notes:

- Credential errors are deliberately generic to reduce account enumeration.
- Tenant resolution is server-side (D-019): the user is looked up by `email`. When `company_code` is supplied it narrows the lookup to that tenant. When it is omitted and the email matches exactly one tenant, that tenant is used. When it is omitted and the email matches several tenants, the API returns the same generic `AUTH_INVALID_CREDENTIALS` as a wrong password and never reveals that the email exists in multiple tenants.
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
    alt Not found or expired
        A-->>C: 401 AUTH_UNAUTHENTICATED (clear cookie)
    else Found but already rotated (reuse) or revoked
        A->>D: Revoke entire token family and session
        A->>D: Audit token.reuse_detected (security event)
        A-->>C: 401 AUTH_TOKEN_REUSED (reuse) or AUTH_SESSION_REVOKED (clear cookie; force login)
    else Active
        A->>D: Validate session not revoked, user/tenant active
        A->>S: Mark old token rotated
        A->>S: Issue new refresh token in same family + new access JWT
        A->>D: Persist rotation; audit token.refreshed
        A-->>C: 200 { accessToken, expiresIn } + Set-Cookie(new refresh)
    end
```

Reuse detection is the core theft signal: a correctly rotated token must never be presented twice. The response to reuse is to invalidate the whole family and session, not just the presented token.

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
| Password change | All sessions except the current one *(open)* | `password_changed` |
| Admin password reset (D-014) | All sessions of target user | `admin_reset` |
| Account/tenant deactivated | All sessions | `account_disabled` |
| Refresh reuse detected | Token family/session | `reuse_detected` |
| Tenant/owner mismatch | Session | `principal_mismatch` |
| Admin revoke *(if exposed)* | Target session(s) | `admin_revoke` |

Because every request checks the session row, revocation is effective immediately even though the access JWT is stateless and not yet expired.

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
        U->>A: POST /auth/login {email, password, company_code?}
        A->>D: Credentials valid; must_change_password = true
        A-->>U: 200 { passwordChangeRequired: true, restricted access }
        U->>A: POST /auth/change-password {current_password, new_password}
        A->>D: Verify current, validate policy, store new Argon2id hash
        A->>D: Clear must_change_password; revoke other sessions; audit password.changed
        A-->>U: 204 (normal login follows)
    end
```

Only roles holding `user:manage` may trigger a reset; in the MVP matrix that is Company Admin ([[PERMISSION-MATRIX]]). HR Admin does not hold `user:manage` unless the matrix changes.

The temporary password is supplied by the administrator in the request body. The server validates it, stores only its Argon2id hash, and returns `204 No Content` with no body. It must never be returned in a response, written to logs, or stored in the audit trail; the audit event records only the acting admin, target user, tenant, and optional reason. Delivery is out of band because email infrastructure is deferred.

## 5. Data flow

Session state is server-side in PostgreSQL. The canonical **proposed** schema is the `sessions` table in [[DATABASE-DESIGN]] §4.3 (not yet approved): one row per refresh token, with `tenant_id`, `user_id`, `refresh_token_hash`, `family_id`, `replaced_by_session_id`, `expires_at`, `revoked_at`, `ip_address`, `user_agent`, and `created_at`.

Semantics this architecture assumes:

- A login creates the first row of a new rotation family (`family_id`).
- Each successful refresh marks the presented row as rotated (via `replaced_by_session_id`) and inserts a successor row in the same family.
- Presenting a row that already has a successor, or that is revoked, is theft evidence: revoke every row in the family.
- The access-token `sid` identifies the **family** (stable across rotation) so the per-request revocation check is a simple lookup. Using the row id and resolving the family is an alternative *(open)*.
- Logout revokes the family; password change/reset revokes all families of the user.
- Only the hash is stored; the raw refresh token never touches the database or logs.

Indexes, unique constraints, and referential actions are recorded in [[DATABASE-DESIGN]]. Retention of expired/revoked rows for audit is **open**.

Cross-document assumption: `sessions` rows are tenant-scoped and are accessed before authentication only through the narrowly-scoped auth repository described in [[TENANT-ISOLATION-ARCHITECTURE]] §4.3.

## 6. API interactions

Endpoint names, payloads, and error codes below are **proposed**; the final contract is owned by [[API-CONTRACT]] and the OpenAPI document.

| Method | Path | Purpose | Success | Proposed errors |
|---|---|---|---|---|
| POST | `/auth/login` | Authenticate, create session. | 200 access token (+ cookie/refresh body) | `AUTH_INVALID_CREDENTIALS`, `AUTH_ACCOUNT_DISABLED`, `AUTH_RATE_LIMITED` |
| POST | `/auth/refresh` | Rotate refresh token, issue access token. | 200 access token (+ rotated refresh) | `AUTH_UNAUTHENTICATED`, `AUTH_TOKEN_REUSED`, `AUTH_SESSION_REVOKED` |
| POST | `/auth/logout` | Revoke current session. | 204 | `AUTH_UNAUTHENTICATED` |
| POST | `/auth/change-password` | Change own password (including forced change). | 204 | `AUTH_INVALID_CREDENTIALS`, `AUTH_PASSWORD_POLICY` |
| POST | `/users/{userId}/password-reset` | Admin sets a temporary password (D-014, D-017). | 204 (no body) | `AUTH_PASSWORD_POLICY`, `AUTH_FORBIDDEN`, `NOT_FOUND` |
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
| Unknown email or wrong password | Same generic 401 `AUTH_INVALID_CREDENTIALS`; dummy Argon2id verification; audit failure; rate-limit → `AUTH_RATE_LIMITED` *(threshold open)*. |
| Inactive user or tenant | Reject; do not issue tokens (`AUTH_ACCOUNT_DISABLED`, 403; exact shape AUTH-OQ-11). |
| Access token expired | 401 `AUTH_TOKEN_EXPIRED`; client performs one refresh and retries; no infinite retry loop. |
| Refresh token missing/expired | 401 `AUTH_UNAUTHENTICATED`; clear cookie; force login. |
| Refresh token revoked | 401 `AUTH_SESSION_REVOKED`; clear cookie; force login. |
| Refresh token reused | Revoke family + session; audit security event; 401 `AUTH_TOKEN_REUSED` and force login. |
| Session revoked (logout, reset, password change) | Access token rejected on next request with `AUTH_SESSION_REVOKED` because the session check fails. |
| Concurrent refresh *(AUTH-OQ-10)* | Must not corrupt the family; resolution open (serialize or short grace window). |
| Database unavailable | Fail closed (503); never skip authentication or tenant checks. |
| Clock skew | Small configured leeway *(open)*; do not disable expiry checks. |
| Token `tid`/`sub` mismatch with session | Revoke session; audit `principal_mismatch`; 401. |
| Change-password attempted while not in forced state | Treated as a normal self-service change if allowed; otherwise 409 *(open)*. |
| Protected endpoint while `must_change_password` | 403 `AUTH_PASSWORD_CHANGE_REQUIRED`; only change-password and logout are allowed. |
| Cookie absent on web refresh | 401; do not fall back to a header or body token on web. |

## 8. Security and tenant isolation

### 8.1 Web cookie and CSRF

- Refresh cookie attributes: `HttpOnly`, `Secure` (except localhost development), `SameSite=Strict` or `Lax` *(AUTH-OQ-07)*, `Path` limited to the refresh/logout endpoints, host-only (no broad `Domain`).
- Normal API calls use `Authorization: Bearer`, which is not sent automatically by browsers and is therefore not CSRF-susceptible.
- The refresh endpoint *is* cookie-driven and needs CSRF defense: SameSite plus either a double-submit CSRF token or a required custom header *(open)*.
- Access tokens stay in memory, never `localStorage`/`sessionStorage`.

### 8.2 Mobile

- Refresh token in platform secure storage; access token in memory.
- No cookie handling on mobile.
- Device compromise is a residual risk; reuse detection and short access lifetime limit impact.

### 8.3 Password and credential handling

- Argon2id for all password and temporary-password hashes (D-008). Parameters *(AUTH-OQ-05)* must be benchmarked, not guessed.
- Password policy (D-022): minimum 12 characters; passphrases allowed; no mandatory composition rules; authentication rate limiting; no forced periodic expiry. Forced change applies only after an admin reset.
- Temporary passwords are single-use in effect: `must_change_password` forces replacement; all prior sessions are revoked. They are never returned or logged (D-017).
- Credentials are compared with constant-time verification where applicable.

### 8.4 Token and JWT hardening

- Pin the accepted algorithm; reject `none` and algorithm substitution.
- Validate signature, `exp`, `iss`, `aud`; keep keys out of source control.
- Never log tokens, cookies, password hashes, or raw credentials; redact `Authorization` and `Cookie` headers.
- Refresh token lookup uses a constant-time comparison or a unique hash lookup.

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
| CSRF on refresh | SameSite + CSRF token/custom header *(open)* | Misconfiguration. |
| Refresh replay | Family revocation on reuse | False positives under concurrency (AUTH-OQ-10). |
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
| `auth.session.revoked` | user/admin/system | sessionId, reason |
| `auth.logout` | user | sessionId |
| `auth.password.reset_requested` | admin | adminId, targetUserId, tenantId |
| `auth.password.changed` | user | userId, tenantId, forced (bool) |
| `auth.authorization.denied` | user | userId, tenantId, permission/route, requestId |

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

No data migration is required for a greenfield database. Parameter values must be decided before implementation is considered done.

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
