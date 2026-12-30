---
id: ADR-004
type: architecture-decision
status: proposed
owner: SA
created: 2026-12-18
updated: 2026-12-29
tags: [hris, architecture, adr, security, authentication, tenant-isolation, audit]
---

# ADR-004 — SYS security, tenant, and audit parameters

## Status

Proposed document; parameter baseline **approved**. This ADR records the SYS parameters for the MVP. As of **D-032 (2026-12-18)**, the values marked **Adopted default (configurable)** are the founder-approved **MVP implementation baseline**. "Approved baseline" means approved for MVP implementation only: every value remains configurable, and none is a legal or regulatory guarantee. Argon2id must still be benchmarked on target hardware before production release, and a production security review remains mandatory.

Three parameters carry additional founder decisions: audit retention `AUD-P-04` is **365 days, configurable (demo default)**, approved with conditions by D-026 (production retention requires legal/regulatory verification; no universal-compliance claim); client IP representation (`AUTH-P-13`, `AUD-P-01`) uses a keyed hash with no raw IP persistence (D-033); and self-service password change preserves the current session family while revoking the others (`AUTH-P-14`, D-034). The four-role MVP set used by the permission split was reconfirmed by D-025 (Company Admin, HR Admin, Manager, Employee).

## Context

The authentication, tenant-isolation, and audit designs are approved in principle, but several implementation parameters were still open: token lifetimes and signing, Argon2id cost, refresh-token hashing, cookie/CSRF mechanics, refresh concurrency, rate-limit thresholds, and the response for an inactive account (AUTH-OQ-02/03/05/06/07/08/10/11). Tenant-isolation policy details (raw SQL review, background-job context) and audit fields/retention were also open (TEN-OQ-05/07).

Leaving these open blocks backend implementation and makes web/mobile/backend contracts diverge. Hardcoding them would violate the requirement that demo values are configurable (D-006, D-007).

This ADR also records the permission split for work locations and company settings (review findings M-07 and M-16): the two work-location permissions stay separate and enforceable, and the company-settings endpoints are owned by `company_settings:manage`.

## Decision drivers

- Approved decisions D-005 (permission-based authorization), D-008 (hybrid JWT + rotating refresh), D-009 (tenant isolation), D-017 (admin reset), D-019 (tenant login resolution), D-022 (password policy).
- No Redis/BullMQ in the MVP: session state lives in PostgreSQL.
- Values must be configuration, never hardcoded.
- Tenant isolation and backend authorization must never be weakened for convenience.
- Secrets, tokens, precise location, and unnecessary personal data must never be logged.
- Web and mobile share the API contract; only token storage differs.
- A default must be explicit and reviewable rather than silently invented.

## Options considered

### Option A — Leave every parameter open until implementation
- Pros: no premature commitment.
- Cons: blocks BE/FE/mobile parallel work, invites divergent guesses, and leaves security behavior undefined.

### Option B — Adopt explicit, configurable defaults with status labels (chosen)
- Pros: unblocks implementation, keeps values configurable, separates an approved MVP baseline from legal guarantees, and gives tests concrete expectations.
- Cons: defaults may still change after benchmark, legal review, or founder approval.

### Option C — Hardcode the demo values
- Pros: simplest.
- Cons: violates the configurable-value requirement and makes production tuning a code change. Rejected.

## Decision

Adopt **Option B**. Each parameter below is configuration with an explicit key and a status.

### Authentication parameters

| ID | Parameter | Adopted value | Status | Resolves | Notes |
|---|---|---|---|---|---|
| AUTH-P-01 | Access-token TTL | 15 minutes | Adopted default (configurable) | AUTH-OQ-02 | Short enough to bound stolen-token use; the session check still enables immediate revocation. |
| AUTH-P-02 | Refresh-token TTL | 7 days, sliding | Adopted default (configurable) | AUTH-OQ-02 | The first rotation extends the sliding window, bounded by AUTH-P-03. Eligible grace retries preserve the committed successor expiry. |
| AUTH-P-03 | Absolute session lifetime | 30 days | Adopted default (configurable) | AUTH-OQ-02 | Hard cap regardless of activity; re-login required after it. Persisted per family as immutable `sessions.absolute_expires_at`, copied unchanged to every successor; refresh is refused after it regardless of sliding expiry, and it is never re-derived from retained rows. Refusal uses `401 AUTH_SESSION_REVOKED`; `AUTH_SESSION_EXPIRED` is not a registry code. |
| AUTH-P-04 | Access-JWT signing and keys | HS256 with a 256-bit secret; `kid` header; active + previous key accepted; 90-day rotation; secret from environment/secret manager | Adopted default (configurable) | AUTH-OQ-03 | HS256 suits one issuer/verifier in the modular monolith; revisit if independent verifiers appear. Never commit keys. |
| AUTH-P-05 | Argon2id cost | `m=19456` KiB, `t=2`, `p=1`; salt 16 B; hash 32 B | Adopted default (configurable) | AUTH-OQ-05 | Benchmark on target hardware and tune **upward**; never below this baseline without justification. |
| AUTH-P-06 | Refresh-token material | 256-bit random root; 256-bit HMAC-SHA-256 successor; SHA-256 hash at rest; constant-time verification | Adopted default (configurable) | AUTH-OQ-06 | D-057 approves a dedicated versioned 256-bit key ring for successors. See [[AUTHENTICATION-ARCHITECTURE#Successor derivation and recovery]]. |
| AUTH-P-07 | Web refresh cookie | `HttpOnly; Secure; SameSite=Lax; Path=/auth;` no `Domain`; login `Max-Age` = refresh TTL; refresh `Expires` = committed successor expiry | Adopted default (configurable) | AUTH-OQ-07 | Host-only cookie. `Secure` may be relaxed for localhost development. Refresh responses use the committed successor's absolute cookie expiration timestamp to preserve its lifetime on retries. |
| AUTH-P-08 | CSRF defense (refresh/logout) | Origin/Referer validation **plus** a double-submit `X-CSRF-Token` header | Adopted default (configurable) | AUTH-OQ-07 | Applies to the cookie-driven endpoints; Bearer API calls are not CSRF-susceptible. |
| AUTH-P-09 | Mobile refresh storage | Keychain `afterFirstUnlockThisDeviceOnly` (iOS) / Keystore-backed encrypted storage (Android); rotated successor returned in the JSON body | Adopted default (configurable) | AUTH-OQ-08 | Access token stays in memory; no cookies on mobile; the refresh token is never logged. |
| AUTH-P-10 | Concurrent refresh | Client single-flight; 30-second server grace returns the same immediate successor without another rotation or expiry change; reuse outside grace revokes the family | Approved clarification (D-057) | AUTH-OQ-10 | Prevents false reuse detection on retries without weakening theft detection. `sessions.rotated_at` on the predecessor records the rotation instant that bounds grace. Missing key material for an eligible retry returns `503 AUTH_REFRESH_UNAVAILABLE` without revocation or credential changes. No row needed for the anchor may be purged before `absolute_expires_at`. |
| AUTH-P-11 | Rate limiting / lockout | 5 failed attempts / 15 min / account and 20 / 15 min / IP → `429 AUTH_RATE_LIMITED`; 15-minute lockout after 10 failures; no permanent lock | Adopted default (configurable); interpretation clarified by founder 2026-12-19 (FF-05 Option A) | AUTH-OQ-04 thresholds | Values are configuration; the policy shape follows D-022. FF-05 interpretation: attempts 1–5 are password-evaluated; attempts 6–10 are counted and rejected with 429; the 10th sets the 15-minute lockout. Numeric thresholds are unchanged; "10 failures" is read as the 10th counted attempt. |
| AUTH-P-12 | Inactive-account response | Valid credentials + disabled user/tenant → `403 AUTH_ACCOUNT_DISABLED`; invalid credentials → generic `401 AUTH_INVALID_CREDENTIALS`; rate-limit lockout → `429 AUTH_RATE_LIMITED` | Adopted default (configurable) | AUTH-OQ-11 | The password is verified **before** any account-status disclosure, so an attacker without the password learns nothing. `LOCKED` due to rate limiting is a 429, not a 403. |
| AUTH-P-13 | Client IP at rest (sessions) | Keyed HMAC-SHA-256 `ip_hash` using a server-held secret; no raw IP column. Same representation as audit `ip_hash`. | **Approved baseline (D-033, 2026-12-18)** | KI-008 | Preserves correlation for security investigation without raw-IP retention. The secret comes from environment/secret storage; rotating it makes older hashes non-correlatable. Retention follows the session row. |
| AUTH-P-14 | Password-change session scope | Self-service password change revokes all other active session families; the current authenticated family is preserved. Admin reset revokes all sessions. | **Approved (D-034, 2026-12-18)** | Password-change revocation scope | Other devices receive `401 AUTH_SESSION_REVOKED`. Audit `auth.password.changed` and revocations with counts/reason codes only, never passwords, tokens, or secrets. |

AUTH-OQ-08 (web vs mobile refresh transport) is resolved by the contract: web uses the `Set-Cookie` refresh cookie; mobile sends the refresh token in the JSON body and stores it per AUTH-P-09.

Clock-skew leeway is a small implementation constant (seconds), not a security parameter; it must never disable expiry checks.

### Tenant parameters

| ID | Parameter | Adopted value | Status | Resolves | Notes |
|---|---|---|---|---|---|
| TEN-P-01 | Tenant-context lifecycle | Request-scoped context established after authentication via `AsyncLocalStorage`; cleared when the request ends; explicit context in background jobs; pre-authentication access only through the SYS auth repository | Adopted default (configurable) | TEN-OQ-07 | Missing context is an error, never "all tenants". No general system context is exposed outside auth/jobs. |
| TEN-P-02 | Prisma enforcement | Default-deny tenant model registry; inject `where`/`data`; rewrite `findUnique` to a tenant-filtered equivalent; validate nested writes | Adopted default (configurable) | M-07-adjacent schema rule, TEN-OQ-01 direction | The exact Prisma extension API version remains TEN-OQ-01. |
| TEN-P-03 | Raw SQL policy | Parameterized only; explicit `tenant_id` predicate on every tenant table; allowlist and review; `$queryRawUnsafe` banned | Adopted default (configurable) | TEN-OQ-05 | The extension cannot rewrite arbitrary SQL; review and tests are the control until RLS. |
| TEN-P-04 | Transaction ordering | Establish tenant context **before** opening a transaction; no cross-tenant operation inside one transaction | Adopted default (configurable) | — | Keeps `SET LOCAL`/RLS adoption possible later. |
| TEN-P-05 | Negative-test fixture | Every endpoint has a two-tenant fixture covering read, update, delete, and approve: cross-tenant returns `404`; a client-supplied tenant field returns `400 TENANT_CONTEXT_FORBIDDEN` | Adopted default (configurable) | TEN-OQ-03 verification | Extends the NT-TEN set in [[TENANT-ISOLATION-ARCHITECTURE]] §8.5. |

### Audit parameters

| ID | Parameter | Adopted value | Status | Resolves | Notes |
|---|---|---|---|---|---|
| AUD-P-01 | Audit record fields | `id`, `tenant_id`, `actor_user_id` (nullable), `actor_type`, `action`, `entity_type`, `entity_id`, redacted `before`/`after`, `request_id`, `ip_hash`, `user_agent`, `created_at` | Adopted default (configurable) | Audit field gap | No passwords, tokens, hashes, or precise coordinates. `ip_hash` is a keyed HMAC-SHA-256 of the client IP using a server-held secret; the raw address is never persisted (D-033). Sessions use the same representation (AUTH-P-13). |
| AUD-P-02 | Attribution | Nullable `actor_user_id` plus `actor_type` enum (`USER`, `SYSTEM`). System jobs set `actor_type=SYSTEM` with a descriptive action; they never use a synthetic UUID. | Adopted default (configurable) | — | The actor comes from the authenticated principal, never from the client. |
| AUD-P-03 | Integrity | Append-only; the application role has no `UPDATE`/`DELETE` grant; ids are immutable and never reused; a hash chain is optional future hardening | Adopted default (configurable) | — | Tamper evidence is primarily via database privileges. |
| AUD-P-04 | Retention | 365 days, configurable (demo default) | **Approved with conditions (D-026, 2026-12-18)** | D-023 adjacent | Founder-approved as the demo default only. Production retention requires legal/regulatory verification before it is treated as compliant, and no universal-compliance claim is made. Purge strategy is in [[SECURITY-DESIGN]] §8. |

### Work-location and company-settings permission split (M-07, M-16)

| Operation | Permission |
|---|---|
| `POST /work-locations` — identity; policy initialized from tenant defaults | `work_location:manage` |
| `PATCH /work-locations/{id}` — name, coordinates, IANA timezone, `is_active` | `work_location:manage` |
| `PATCH /work-locations/{id}/attendance-policy` — radius, accuracy threshold, grace, schedule start/end, working days | `attendance_config:manage` |
| `GET /work-locations`, `GET /work-locations/{id}` | `work_location:manage` **or** `attendance_config:manage` **or** `employee:manage` (read-only reference) |
| `GET`/`PATCH /company-settings` — tenant profile and policy defaults | `company_settings:manage` |

The two work-location write permissions are **never merged**. Reads are always tenant-scoped; an Employee sees only their assigned location through ESS, and a Manager has no work-location list access. The [[PERMISSION-MATRIX]] is BA-owned and will be aligned to this rule; the endpoint-to-permission mapping lives in [[API-CONTRACT]].

## Consequences

### Positive
- Backend, web, and mobile can implement against one concrete contract.
- Tests get exact expectations (TTLs, error codes, cookie attributes, grace window).
- Every value remains configuration for the demo and production tuning.
- The inactive-account behavior is now unambiguous and consistent with the existing `AUTH_ACCOUNT_DISABLED` registry entry.
- The M-07/M-16 permission split is explicit without changing the business matrix.

### Negative / trade-offs
- Defaults may change after benchmarking (Argon2id), legal review (retention), or founder review.
- HS256 requires careful key custody; asymmetric signing would add deployment complexity not justified for the MVP.
- A 30-second refresh grace slightly widens the replay window, but only for a token whose successor is already known to the legitimate client.
- More configuration keys to validate at startup.

## Security and operational impact

- Secrets come only from environment/secret storage; never from the repository.
- Access and refresh tokens, cookies, password hashes, and precise location are never logged; `ip_hash` replaces raw IPs in audit.
- Inactive-account responses are only distinguishable **after** a correct password, preserving enumeration resistance.
- Rate limiting is enforced before expensive password verification where possible, and lockouts are temporary.
- Tenant context fails closed; raw SQL is allowlisted and reviewed.
- Audit rows are append-only at the database-privilege level.
- No claim of legal compliance is made; retention values require verification.

## Migration / rollout plan

Greenfield; no data migration. Bind each value as validated configuration (environment or a config file) with safe non-production defaults. Apply the parameters when the SYS auth, tenant extension, and audit modules are implemented. Re-run the Argon2id benchmark on target hardware and record any upward tuning here. Production retention remains blocked on legal input. Per D-032, the Argon2id benchmark is required before production release and a production security review is mandatory; neither is satisfied by this documentation.

## Related documents

- [[AUTHENTICATION-ARCHITECTURE]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[SECURITY-DESIGN]]
- [[API-CONTRACT]]
- [[DATABASE-DESIGN]]
- [[ADR-001-authentication-and-session]]
- [[ADR-002-tenant-isolation]]
- [[PERMISSION-MATRIX]]
- [[DECISION-REGISTER]]
- [[HRIS-MVP-demo]]
- [[TEMPLATE-ADR]]

## Change history
| Date | Change | Author |
|---|---|---|
| 2026-12-19 | AUTH-P-11 interpretation clarified per the founder's FF-05 Option A approval: attempts 1–5 are password-evaluated, 6–10 are counted and rejected 429, and the 10th sets the 15-minute lockout. Numeric thresholds are unchanged. | orchestrator |
| 2026-12-29 | Clarified AUTH-P-06 and AUTH-P-10 under D-057, including immediate successor identity and transient key unavailability. | SA |
