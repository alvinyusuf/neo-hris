---
id: ARCH-SEC-001
type: security-design
status: proposed
owner: SA
created: 2026-12-15
updated: 2026-12-17
tags: [hris, security, privacy]
---

# Security and Privacy Design

> **Decision status:** Controls below marked **approved** come from founder decisions D-005, D-008, D-009, D-014, and D-015 ([[DECISION-REGISTER]]). Details marked *(open)* are not decided and are not implementation contracts. This document summarizes and links; it does not duplicate the detailed designs in [[AUTHENTICATION-ARCHITECTURE]] and [[TENANT-ISOLATION-ARCHITECTURE]].

## 1. Data sensitivity

HRIS handles employee identity, employment, leave, and attendance location information. Treat these as sensitive business and personal data. Location coordinates and leave reasons are personal data; passwords, tokens, and hashes are secrets and must never be logged.

Demo, test, and screenshot data must be synthetic (D-012). No real employee data is allowed in fixtures.

## 2. Minimum controls

**Approved baseline:**

- Authenticate every protected request.
- Enforce authorization server-side.
- Enforce tenant isolation on every company-owned read/write.
- Apply least privilege and minimize returned personal fields.
- Store password hashes with Argon2id.
- Protect secrets and tokens; never log them.
- Record security-relevant changes in audit logs.
- Use synthetic employee data in demo/test environments.
- Avoid logging precise location and unnecessary personal information.
- Validate untrusted input at API boundaries.

These are unchanged in intent; the sections below make them concrete.

## 3. Authentication and session security

**Approved (D-008, D-014).** Full design: [[AUTHENTICATION-ARCHITECTURE]]; decision: [[ADR-001-authentication-and-session]].

Summary of approved controls:

- Hybrid short-lived JWT access token plus rotating opaque refresh token.
- Refresh tokens are stored hashed only; rotated on every use; reuse revokes the token family and session.
- Sessions are revocable; logout, password change, admin reset, and deactivation take effect immediately.
- Web: refresh token in an `HttpOnly; Secure; SameSite` cookie; access token in memory (never `localStorage`).
- Flutter: refresh token in platform secure storage; access token in memory.
- Argon2id password hashing.
- Admin-assisted reset issues a temporary password and forces a password change at next login (D-014).

Open: token lifetimes, signing algorithm/key management, login tenant resolution, password policy, Argon2id cost, CSRF mechanism, refresh concurrency, temporary-password delivery, lockout thresholds ([[AUTHENTICATION-ARCHITECTURE]] §2.3).

## 4. Authorization

**Approved (D-005, D-015).**

- Authorization is permission-based; roles are collections of permissions so they can evolve.
- MVP roles: Company Admin, HR Admin, Manager, Employee. Super Admin is deferred.
- Managers access direct reports only; Company Admin has company-level administrative access.
- Guards enforce coarse route permissions; services enforce object ownership, status, and scoping ([[PERMISSION-MATRIX]]).
- No self-approval, including HR Admin fallback.

Open: final permission naming, whether HR Admin may see medical leave reasons, manager access to subordinate balances, Company Admin as approver, team attendance view ([[PERMISSION-MATRIX]] §9).

## 5. Tenant isolation

**Approved (D-009).** Full design: [[TENANT-ISOLATION-ARCHITECTURE]]; decision: [[ADR-002-tenant-isolation]].

Summary of approved controls:

- Shared schema with `tenant_id` on every company-owned table.
- Tenant identity comes only from the authenticated principal; clients cannot set tenant context.
- A Prisma Client Extension enforces tenant scoping with a default-deny model registry.
- Composite foreign keys including `tenant_id` reject cross-tenant relations at the database level.
- Raw SQL must respect tenant isolation (parameterized, explicitly predicated, reviewed, tested).
- Negative integration tests with two tenants are mandatory.
- Self-hosted single-tenant deployments use the same schema and enforcement, with no bypass flag.

Open: RLS timeline, per-tenant uniqueness, cross-tenant error semantics, raw SQL allowlist, exempt tables, background-job context ([[TENANT-ISOLATION-ARCHITECTURE]] §2.3).

## 6. Transport, cookies, and browser security

- HTTPS is mandatory outside local development (D-011).
- Web refresh cookie: `HttpOnly`, `Secure`, `SameSite` *(open: Strict vs Lax)*, path-limited, host-only.
- Access tokens are sent as `Authorization: Bearer`, not as cookies, avoiding CSRF on normal API calls.
- The cookie-driven refresh endpoint needs CSRF defense (double-submit token or required custom header) *(open)*.
- Content Security Policy for the web app is recommended but **open**; it is not an approved requirement yet.
- CORS must allow only the known web origin(s) and required headers.

## 7. Passwords and credentials

- Argon2id for passwords and temporary passwords (D-008).
- Credential errors are generic to reduce account enumeration; perform a dummy hash for unknown users.
- Password policy (length, complexity, expiry, lockout) is **open** ([[HRIS-MVP-demo]] Annex A.5; AUTH-OQ-04).
- Temporary passwords are single-use in effect via forced change and session revocation.
- Secrets (JWT keys, database credentials) come from environment/secret storage, never the repository.

## 8. Audit and monitoring

Security-relevant events are recorded without secrets: login success/failure, token refresh, refresh reuse detection, session revocation, logout, password reset request/completion, password change, and authorization denials. The event table is in [[AUTHENTICATION-ARCHITECTURE]] §9. Audit log read access is permission-gated ([[PERMISSION-MATRIX]]); the MVP has no audit UI.

Open: retention period, alert thresholds, whether cross-tenant denials are audited, and who can read audit logs beyond the current matrix.

## 9. Privacy and data handling

- Precise location is not logged by the application; it is stored only as required attendance data ([[SRS-ATTENDANCE]] §10).
- Access to attendance and leave reasons is scoped by role and object ownership.
- Personal data retention/deletion/export is **open**; see also OQ-ATT-01 (location retention) and OQ-LEV-02.
- No production personal data in demo/test/screenshots.

## 10. Open security items

| Item | Source |
|---|---|
| Password policy, lockout, rate limits | AUTH-OQ-04 |
| Token lifetimes, signing keys, Argon2id cost | AUTH-OQ-02/03/05 |
| CSRF mechanism and cookie policy | AUTH-OQ-07 |
| Login tenant resolution | AUTH-OQ-01 |
| Temporary-password delivery | AUTH-OQ-09 |
| Concurrent refresh behavior | AUTH-OQ-10 |
| Location data retention | OQ-ATT-01 |
| RLS adoption | TEN-OQ-06 |
| Cross-tenant error semantics | TEN-OQ-03 |
| Audit retention and access | [[PERMISSION-MATRIX]] §9 |
| CSP adoption | This document §6 |

## 11. Compliance caution

Do not claim legal or regulatory compliance based only on these controls. Payroll, tax, employment, and privacy obligations must be validated against current rules and qualified advice before commercial deployment.

## Related documents

- [[AUTHENTICATION-ARCHITECTURE]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[ADR-001-authentication-and-session]]
- [[ADR-002-tenant-isolation]]
- [[PERMISSION-MATRIX]]
- [[SYSTEM-ARCHITECTURE]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[DECISION-REGISTER]]
- [[HRIS-basic-knowledge]]
- [[HRIS-MVP-demo]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-15 | Initial security and privacy baseline. | SA |
| 2026-12-17 | Linked and summarized the approved authentication/session and tenant-isolation controls (D-005, D-008, D-009, D-014, D-015); added ADR links; kept open items open. | SA |
