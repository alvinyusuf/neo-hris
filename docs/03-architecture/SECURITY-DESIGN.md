---
id: ARCH-SEC-001
type: security-design
status: proposed
owner: SA
created: 2026-12-15
updated: 2026-12-29
tags: [hris, security, privacy]
---

# Security and Privacy Design

> **Decision status:** Controls below marked **approved** come from founder decisions D-005, D-008, D-009, D-014, D-015, D-017, D-019, D-022, D-023, and D-024 ([[DECISION-REGISTER]]). Implementation parameters in [[ADR-004-sys-security-parameters]] are now the founder-approved **MVP baseline** (D-032); they remain configurable and are not a legal or regulatory guarantee. Argon2id must be benchmarked before production, and a production security review is mandatory. Details marked *(open)* are not decided and are not implementation contracts. This document summarizes and links; it does not duplicate the detailed designs in [[AUTHENTICATION-ARCHITECTURE]] and [[TENANT-ISOLATION-ARCHITECTURE]].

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
- Refresh credentials are stored as hashes. The first use rotates to a single immediate successor. Eligible retries inside grace recover that successor, and reuse outside grace revokes the affected family. See [[AUTHENTICATION-ARCHITECTURE#Successor derivation and recovery]].
- Sessions are revocable; logout, password change, admin reset, and deactivation take effect immediately.
- Web: refresh token in an `HttpOnly; Secure; SameSite` cookie; access token in memory (never `localStorage`).
- Flutter: refresh token in platform secure storage; access token in memory.
- Argon2id password hashing.
- Admin-assisted reset: the administrator supplies a temporary password; the server validates policy, stores only an Argon2id hash, revokes all sessions, sets `must_change_password`, returns `204` with no body, and never returns or logs the password (D-014, D-017).
- Login resolves the tenant server-side from `email` plus an optional `company_code`; ambiguous matches return the generic credential error (D-019).
- Password policy: minimum 12 characters, passphrases allowed, no mandatory composition, rate limiting, no forced periodic expiry (D-022).
- Inactive account: the password is verified first; valid credentials + disabled user/tenant → `403 AUTH_ACCOUNT_DISABLED`, invalid credentials → generic `401`, lockout → `429` (AUTH-P-12).

Parameters (configurable defaults, [[ADR-004-sys-security-parameters]]): access JWT 15 min, refresh 7 days sliding, 30-day absolute session, HS256 with `kid` rotation, Argon2id baseline, SHA-256 refresh hashing, `SameSite=Lax` cookie with Origin/Referer + double-submit CSRF, 30-second refresh grace, and rate-limit thresholds. These are the founder-approved MVP baseline (D-032): configurable, subject to an Argon2id benchmark before production, and not a legal guarantee.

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

Raw SQL is parameterized, tenant-predicated, allowlisted, and reviewed; `$queryRawUnsafe` is banned. Background jobs receive an explicit tenant context from trusted input (TEN-P-01, TEN-P-03). Open: RLS timeline, per-tenant uniqueness, and exempt tables ([[TENANT-ISOLATION-ARCHITECTURE]] §2.3). Cross-tenant error semantics are resolved: `400 TENANT_CONTEXT_FORBIDDEN` for a supplied tenant field, `404` for a cross-tenant resource.

## 6. Transport, cookies, and browser security

- HTTPS is mandatory outside local development (D-011).
- Web refresh cookie (AUTH-P-07): `HttpOnly; Secure; SameSite=Lax; Path=/auth`, and host-only (no `Domain`). Login uses `Max-Age` equal to the refresh TTL. Refresh sets a fixed `Expires` from the committed successor expiry.
- Access tokens are sent as `Authorization: Bearer`, not as cookies, avoiding CSRF on normal API calls.
- The cookie-driven refresh/logout endpoints require Origin/Referer validation **plus** a double-submit CSRF token (AUTH-P-08); SameSite=Lax alone is not sufficient.
- Content Security Policy for the web app is recommended but **open**; it is not an approved requirement yet.
- CORS must allow only the known web origin(s) and required headers.

## 7. Passwords and credentials

- Argon2id for passwords and temporary passwords (D-008).
- Credential errors are generic to reduce account enumeration; perform a dummy hash for unknown users.
- Password policy (D-022): minimum 12 characters, passphrases allowed, no mandatory composition rules, rate limiting, no forced periodic expiry. Lockout/rate-limit thresholds remain open.
- Temporary passwords are single-use in effect via forced change and session revocation; they are supplied by the administrator, hashed with Argon2id, and never returned or logged (D-017).
- Secrets (JWT keys, database credentials) come from environment/secret storage, never the repository.

## 8. Audit and monitoring

Security-relevant events are recorded without secrets: login success/failure, token refresh, refresh reuse detection, session revocation, logout, password reset request/completion, password change, and authorization denials. The event table is in [[AUTHENTICATION-ARCHITECTURE]] §9. Audit log read access is permission-gated ([[PERMISSION-MATRIX]]); the MVP has no audit UI.

Audit record fields (AUD-P-01): `id`, `tenant_id`, `actor_user_id` (nullable), `actor_type`, `action`, `entity_type`, `entity_id`, redacted `before`/`after`, `request_id`, `ip_hash`, `user_agent`, `created_at`. The actor model (AUD-P-02) is a nullable `actor_user_id` plus `actor_type` (`USER`, `SYSTEM`): system jobs set `actor_type=SYSTEM` with a descriptive action and never a synthetic UUID, and the actor is never taken from the client. Rows are append-only with no `UPDATE`/`DELETE` grant to the application role (AUD-P-03). The `ip_hash` is a keyed HMAC-SHA-256 of the client IP using a server-held secret, never the raw address.

**IP address handling (D-033, KI-008 reconciled).** No raw IP address is persisted in audit events or sessions. Both `audit_logs.ip_hash` and `sessions.ip_hash` store the same keyed HMAC-SHA-256 representation (AUTH-P-13, AUD-P-01); `sessions.ip_address` (raw `inet`) is removed from the design. The HMAC secret comes from environment/secret storage, never the repository. Hashes are not reversible; rotating the secret makes older hashes non-correlatable, which is accepted for privacy. Session hashes are retained with the session row; audit hashes follow audit retention (AUD-P-04). No other raw-IP retention is planned; if one is ever introduced it must be justified, bounded, and documented here.

**Audit retention (AUD-P-04, D-026, approved with conditions).** Audit rows are retained for 365 days by default, configurable per deployment. This is a founder-approved *demo* value with conditions: production retention requires legal/regulatory verification, and no universal-compliance claim is made. The value is configuration, never a hardcoded constant.

**Audit purge strategy.** A scheduled backend job deletes audit rows older than the configured retention window:

- It runs tenant-scoped: it iterates tenants (or runs once per tenant context) and never deletes across tenants in one unscoped statement. Platform-level rows (`tenant_id` null) are handled by an explicitly reviewed branch, not by "all tenants".
- It is idempotent and bounded (batch size), so a retry or overlap deletes nothing twice and cannot hold long locks.
- Deletion is by `created_at < now() - retention`; rows are never updated or selectively rewritten.
- The job records operational evidence only: a `SYSTEM`-actor audit event with the tenant, cutoff timestamp, and deleted-row count. It never logs row contents, personal data, tokens, or precise location.
- It does not touch `attendance_events` location data, which has its own shorter retention and purge job (D-023, §9). The two purges are separate and must not be merged into one destructive job.
- Append-only protection (AUD-P-03) applies to the application role; only the controlled purge path (a dedicated maintenance role or a reviewed security-definer routine) may delete expired rows.

Open: alert thresholds, whether cross-tenant denials are audited beyond metrics, who can read audit logs beyond the current matrix, and the production retention value after legal review.

## 9. Privacy and data handling

- Precise location is not logged by the application; it is stored only as required attendance data ([[SRS-ATTENDANCE]] §10).
- Access to attendance and leave reasons is scoped by role and object ownership.
- **Location retention (D-023):** precise coordinates, accuracy, and computed distance are retained for a configurable window (demo default 90 days) and removed by a scheduled purge job. Non-location attendance facts (event type, timestamps, daily summary, late flags) are retained as business records. The 90-day value is demo configuration, not a claim of universal legal compliance; production retention requires legal/regulatory verification.
- **Leave balance audit (D-024):** cancelling approved leave records the actor, timestamp, reason, and the exact ledger adjustment; consumed leave is not silently refunded.
- Personal-data export and broader deletion workflows remain **open**; see OQ-LEV-02 for the cancelled-leave edge cases.
- No production personal data in demo/test/screenshots.

## 10. Open security items

| Item | Source |
|---|---|
| Argon2id tuning on target hardware | ADR-004 AUTH-P-05 (baseline adopted; tune upward) |
| RLS adoption | TEN-OQ-06 |
| Audit retention (production value after legal review) and audit-log access | ADR-004 AUD-P-04 (demo value approved with conditions, D-026); [[PERMISSION-MATRIX]] §9 |
| CSP adoption | This document §6 |
| Production security review (mandatory before release) | D-032 |
| Alerting thresholds | [[AUTHENTICATION-ARCHITECTURE]] §9 |

Resolved or defaulted: password policy (D-022), login tenant resolution (D-019), temporary-password delivery (D-017), location data retention (D-023), cross-tenant error semantics (TEN-OQ-03), token lifetimes/signing/Argon2id baseline/CSRF/cookie/concurrent refresh/rate-limit thresholds (ADR-004 AUTH-P-01..11), inactive-account response (ADR-004 AUTH-P-12), raw SQL policy and background-job context (ADR-004 TEN-P-01/03).

## 11. Compliance caution

Do not claim legal or regulatory compliance based only on these controls. Payroll, tax, employment, and privacy obligations must be validated against current rules and qualified advice before commercial deployment. The 90-day location retention is demo configuration and is not claimed to satisfy any jurisdiction's requirements.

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
| 2026-12-17 | Applied D-017 (admin-supplied temporary password, never returned), D-019 (login tenant resolution), D-022 (password policy), D-023 (location retention and purge), D-024 (approved-cancellation audit); removed resolved items from the open list. | SA |
| 2026-12-18 | Linked [[ADR-004-sys-security-parameters]]: concrete token/cookie/CSRF/refresh/rate-limit defaults, inactive-account response, audit fields (`request_id`, `ip_hash`) and 365-day configurable retention (legal verification pending), raw SQL policy, and background-job tenant context. Reduced the open list to genuinely open items. | SA |
| 2026-12-18 | Review fix M-3: audit attribution is now nullable `actor_user_id` plus `actor_type` (`USER`, `SYSTEM`); system jobs use `actor_type=SYSTEM` with a descriptive action, never a synthetic UUID. | SA |
| 2026-12-18 | Recorded D-026: 365-day configurable audit retention is approved with conditions (production requires legal/regulatory verification, no universal-compliance claim). Documented the tenant-scoped, idempotent, audited audit-purge strategy and kept it separate from location purging. | SA |
| 2026-12-18 | Recorded D-032 (ADR-004 defaults are the approved MVP baseline; Argon2 benchmark before production; production security review mandatory) and D-033 (no raw IP persistence; keyed HMAC-SHA-256 `ip_hash` in audit and sessions; `sessions.ip_address` removed; KI-008 reconciled). | SA |
| 2026-12-29 | Aligned refresh rotation and reuse semantics with AUTH-P-10 and D-057. | SA |
