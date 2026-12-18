---
id: ADR-001
type: architecture-decision
status: approved
owner: SA
created: 2026-12-17
updated: 2026-12-17
tags: [hris, architecture, adr, authentication, security]
---

# ADR-001 — Authentication and session strategy

## Status

**Accepted.** Founder-approved as D-008 and D-014 in [[DECISION-REGISTER]] (2026-12-17), refined by D-017 (admin-supplied temporary password), D-019 (login tenant resolution), and D-022 (password policy). Parameters not covered by those decisions remain open (see [[AUTHENTICATION-ARCHITECTURE]] §2.3).

## Context

Neoprism HRIS serves two client types (Next.js web, Flutter mobile) against one multi-tenant NestJS API. Sessions must be revocable (logout, deactivation, admin reset), must not require Redis in the MVP, and must protect a web client against token theft via XSS and CSRF. Passwords and temporary passwords must be stored with a modern memory-hard hash.

## Decision drivers

- D-008: hybrid short-lived JWT access + rotating refresh token, hashed refresh storage, reuse detection, revocation, `httpOnly` cookie for web, secure storage for Flutter, Argon2id.
- D-014: admin reset issues a temporary password and forces a change at next login.
- D-009: tenant from the authenticated principal.
- D-005: permission-based authorization.
- No additional infrastructure (no Redis) in the MVP.
- Web and mobile share one API contract but differ in storage.

## Options considered

### Option A — Stateless long-lived JWT only
- Pros: simplest; no session storage; no DB lookup.
- Cons: cannot revoke before expiry; a stolen token stays valid; forced password change cannot invalidate other tokens; fails the revocation requirement.

### Option B — Opaque server-side sessions only
- Pros: simple, immediate revocation; one token concept.
- Cons: a DB lookup on every request; no short-lived access/refresh separation; refresh rotation and reuse detection still need separate handling.

### Option C — Hybrid short-lived JWT access + rotating opaque refresh token (chosen)
- Pros: short exposure window; immediate revocation via a session check; rotation with reuse detection; stateless access verification with one session lookup; works for cookie (web) and secure storage (mobile); no Redis.
- Cons: two token types and more state; concurrent-refresh edge cases; needs a session table.

### Option D — Refresh token in web `localStorage`
- Pros: trivial SPA implementation.
- Cons: any XSS exfiltrates the long-lived token; rejected.

## Decision

Adopt **Option C**:

1. Access token: signed, short-lived JWT carrying only `sub`, `tid`, `sid`, `iat`, `exp`, `jti` (plus issuer/audience if configured). It carries no authoritative permission list; role and permissions are re-resolved server-side per request.
2. Refresh token: opaque high-entropy random value; stored only as a hash; rotated on every successful refresh; reuse of a rotated token revokes the token family and session.
3. Session state lives in PostgreSQL (the `sessions` table defined in [[DATABASE-DESIGN]] and described in [[AUTHENTICATION-ARCHITECTURE]] §5). Every protected request checks that the session family is not revoked.
4. Web: refresh token in an `HttpOnly; Secure; SameSite` cookie; access token in memory. Mobile: refresh token in platform secure storage; access token in memory.
5. Passwords and temporary passwords use Argon2id.
6. Admin-assisted reset: the administrator supplies a temporary password; the server validates policy, stores only its Argon2id hash, sets `must_change_password = true`, revokes all target sessions, and returns `204` with no body. The password is never returned or logged (D-014, D-017).
7. Login is `email` + `password` with an optional `company_code`; the tenant is resolved server-side and ambiguous matches return the generic credential error (D-019).
8. Password policy is a minimum of 12 characters with passphrases allowed, no mandatory composition, rate limiting, and no periodic expiry (D-022).

## Consequences

### Positive
- Revocation is immediate even though access tokens are stateless.
- Refresh theft is detectable through rotation/reuse detection.
- Web refresh token is not readable by JavaScript; access token is short-lived.
- Same API works for web and mobile with different storage adapters.
- No new infrastructure.

### Negative / trade-offs
- One session lookup per request (acceptable for the modular monolith).
- Concurrent refresh from a flaky mobile network can look like reuse; needs a serialization or grace strategy (AUTH-OQ-10).
- Two token lifecycles and more tests.
- Forced-change state adds a restricted-token mode.

## Security and operational impact

- Must pin the JWT algorithm and validate all registered claims.
- Must never log tokens, cookies, or credentials.
- CSRF protection is required on the cookie-based refresh endpoint (AUTH-OQ-07).
- Token lifetimes, lockout thresholds, and Argon2id parameters remain open and must be decided before implementation is considered complete. Password policy is decided (D-022).
- Session-table retention for audit is open.

## Migration / rollout plan

Greenfield; no data migration. Add the session/refresh schema to [[DATABASE-DESIGN]], implement SYS authentication, then integrate web and mobile clients. No application code exists yet ([[CURRENT-STATE]]).

## Related documents

- [[AUTHENTICATION-ARCHITECTURE]]
- [[SECURITY-DESIGN]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[ADR-002-tenant-isolation]]
- [[PERMISSION-MATRIX]]
- [[DECISION-REGISTER]]
- [[API-CONTRACT]]
- [[DATABASE-DESIGN]]
- [[HRIS-MVP-demo]]
