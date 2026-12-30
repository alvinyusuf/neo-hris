---
id: KNOWLEDGE-DECISIONS
type: decision-register
status: approved
owner: orchestrator
updated: 2026-12-30
tags: [hris, decisions]
---

# Decision Register

Record only decisions explicitly confirmed by the founder. Recommendations and assumptions belong in their respective documents until approved.

| ID | Topic | Decision | Status | Source |
|---|---|---|---|---|
| D-001 | Current delivery target | MVP demo is the immediate delivery target | Confirmed in project brief | [[HRIS-MVP-demo]] |
| D-002 | Backend architecture | Modular monolith | Confirmed 2026-12-17 by founder (FD-04) → see D-020; previously proposed in product brief | [[HRIS-basic-knowledge]] |
| D-003 | Tech stack | NestJS, Next.js, Flutter, PostgreSQL, Prisma | Confirmed 2026-12-17 by founder (FD-05) → see D-021; previously proposed in product brief | [[HRIS-basic-knowledge]] |

## Approved decisions (founder, 2026-12-17)

Approved during project initialization after review of the Initialization Decision Brief. These approvals authorize **documentation** work; application scaffolding and development still require explicit founder approval.

| ID | Ref | Topic | Decision | Type |
|---|---|---|---|---|
| D-004 | F-01 | MVP scope | The MVP boundary in [[HRIS-MVP-demo]] §3 is approved with a policy annex for details that remain to be specified. No scope expansion without founder approval. | Product |
| D-005 | F-02 | MVP role set | MVP roles are Company Admin, HR Admin, Manager, and Employee. Super Admin is deferred. Authorization must use a permission-based architecture so roles can evolve. | Product/Security |
| D-006 | F-03 | Attendance policy | IANA timezone per work location; timestamps stored in UTC; tenant default schedule with per-location override; GPS radius 100 m for the demo; GPS accuracy threshold 50 m as a quality gate that must **not** extend the geofence radius; 15-minute grace period; idempotency key for duplicate submission; online-only; clock-in rejected when location permission is denied; attendance events append-only; daily summary uses first clock-in and last clock-out. All values are configurable, never hardcoded. | Business/Technical |
| D-007 | F-04 | Leave policy | Annual entitlement 12 days as demo configuration; annual grant; calendar leave year; no carry-over in the MVP demo; weekends and public holidays excluded; balance deducted at approval; pending requests count toward available-balance validation; overlapping requests rejected; insufficient balance rejected; half-day deferred; pending cancellation allowed; approved cancellation through HR/Admin with audit; manager fallback is HR Admin. Demo values are not universal legal rules and the policy must remain configurable per company. | Business |
| D-008 | F-05 | Authentication | Hybrid short-lived JWT access token plus rotating refresh token; refresh token rotation with hashing and reuse detection; session revocation; secure httpOnly cookie for web; secure storage for Flutter; Argon2id password hashing. | Security |
| D-009 | F-06 | Tenant isolation | Shared schema with `tenant_id` enforced through a Prisma extension. Tenant identity comes only from the authenticated principal; clients may not set tenant context; isolation applies to all tenant-scoped queries; cross-tenant relations are rejected; raw SQL must respect tenant isolation; negative integration tests for cross-tenant access are mandatory. PostgreSQL RLS may be added later as hardening. | Security |
| D-010 | F-07 | Mobile ownership | Add a `mobile-engineer` agent specializing in Flutter/Dart. The `fe` agent remains responsible for Next.js web only; responsibilities must not be mixed. | Delivery |
| D-011 | F-08 | Deployment | Local development uses Docker Compose with PostgreSQL; local testing precedes deployment; a hosted demo is the target deployment; VPS and hosting cost are deferred until the vertical slice is ready; HTTPS is mandatory for GPS testing on physical devices. | Delivery/Technical |
| D-012 | F-09 | Demo organization | The demo uses a fictional company with approximately 50 employees. | Product |
| D-013 | F-10 | Documentation language | Bahasa Indonesia for product/business documentation; English for engineering documentation. | Documentation |
| D-014 | F-11 | Password reset | Admin-assisted reset issues a temporary password and forces a password change at next login. | Business/Security |
| D-015 | F-12 | Access scope | Managers access direct reports only. Company Admin has company-level administrative access. | Business/Security |
| D-016 | F-13 | Half-day leave | Deferred from the MVP. | Product |
| D-017 | FD-01 | Temporary password delivery | Admin-assisted reset with an admin-supplied temporary password. The server validates policy, stores only an Argon2id hash, revokes all sessions, sets `must_change_password = true`, returns HTTP 204, and never returns or logs the plaintext password. Email delivery is deferred. | Security |
| D-018 | FD-02 | Pending leave reservation | Pending requests reserve available balance. Rejection and pending cancellation release the reservation exactly once without changing used balance, using a transaction-safe, idempotent ledger. | Business/Technical |
| D-019 | FD-03 | Tenant login resolution | Login uses company code + email + password. Company code is optional when the email uniquely identifies one tenant and required by hosted clients when it matches multiple tenants. Authentication errors do not disclose tenant existence or membership. Tenant context is established server-side; client tenant IDs are never trusted. **Amended 2026-12-20 by approved Amendment V4 (D-049): the canonical company code is mandatory for Web, Mobile, and API; email-only login and cross-tenant email search are prohibited.** | Security |
| D-020 | FD-04 | Architecture | Modular monolith approved for the MVP, with clear module boundaries and no unnecessary distributed-system complexity. Confirms D-002. | Architecture |
| D-021 | FD-05 | Technology stack | MVP stack approved: NestJS, Next.js, Flutter/Dart, PostgreSQL, Prisma. Redis, BullMQ, and object storage are deferred until justified. Confirms D-003. | Technical |
| D-022 | FD-06 | Password policy | Minimum 12 characters, passphrases supported, no mandatory composition rules, Argon2id hashing, authentication rate limiting, and no forced periodic expiration in the MVP. | Security |
| D-023 | FD-07 | Location data retention | Demo retention configuration is 90 days, configurable, with a documented purge strategy. Attendance business records are separated from precise location data where feasible. Privacy implications documented; production retention requires legal/regulatory verification. 90 days is not claimed as universally compliant. | Privacy |
| D-024 | FD-08 | Approved leave cancellation | HR Admin or authorized Company Admin may cancel approved leave. Only the unused portion is returned; consumed leave is not automatically refunded. Transaction-safe ledger with exactly-once adjustment, recording actor, timestamp, reason, and adjustment details. HR adjustments are auditable. | Business |
| D-025 | FC-01 | MVP role set reconfirmed | The MVP has exactly four roles: Company Admin, HR Admin, Manager, Employee. This reconfirms D-005. | Product |
| D-026 | FC-02 | Audit retention (AUD-P-04) | Demo audit retention is 365 days and configurable. Production retention requires legal/regulatory verification. No universal compliance is claimed. | Security/Privacy |
| D-027 | FC-03 | First vertical slice | SYS authentication, tenant context, permission enforcement, audit service, employee identity CRUD, Next.js web integration, and PostgreSQL integration with negative security tests. | Delivery |
| D-028 | FC-04 | Development architecture | Modular monolith using NestJS, Next.js, Flutter, PostgreSQL, and Prisma. This reconfirms D-002/D-003. | Architecture |
| D-029 | Founder 2026-12-18 | Employee account provisioning | A dedicated `user:provision` permission. HR Admin may provision an Employee login account linked to an existing employee record and may only provision the Employee role. HR Admin cannot create/assign Company Admin, HR Admin, or Manager roles. Company Admin retains full user/role management. Provisioning is tenant-scoped and audited. HR Admin does not receive unrestricted `user:manage`. | Security/Authorization |
| D-030 | Founder 2026-12-18 | Employee lifecycle scope | Complex status-transition and rehire rules are deferred outside Slice 1. Only approved basic employee creation and profile management are implemented. Unresolved lifecycle requirements remain in the issue register. | Product/Business |
| D-031 | Founder 2026-12-18 | Manager employee visibility | Manager access remains detail-only under an explicitly authorized direct-report scope. Manager employee list access is not implemented yet and is revisited after business requirements are approved. | Product/Security |
| D-032 | Founder 2026-12-18 | SYS technical defaults | ADR-004 adopted defaults are approved as the MVP implementation baseline, preserving all configurable parameters and security requirements. Argon2id must be benchmarked before production release; a production security review remains mandatory. | Security/Technical |
| D-033 | Founder 2026-12-18 | IP privacy | Raw IP addresses are not persisted in audit events. Use a documented privacy-preserving hash strategy and reconcile `sessions.ip_address` with the audit schema consistently, preserving security-investigation needs without unnecessary raw-IP retention. | Privacy/Security |
| D-034 | Founder 2026-12-18 | Password-change session scope | On a successful self-service password change, revoke all other active session families of the user and preserve the current authenticated family. The current session stays usable; other devices can no longer authenticate or refresh. Audit the password change and revocations without logging passwords, tokens, or secrets. Founder approved Option B. | Security |
| D-035 | Founder 2026-12-18 | TASK-DB-002 tenant referential integrity baseline | TASK-DB-002 may use only [[DATABASE-DESIGN]] §7 (tenant foreign-key integrity) and §4.4 (nullable tenant context for audit logs). Approved direction: exactly eight `tenant_id → tenants(id)` FKs; `ON DELETE RESTRICT`; `ON UPDATE CASCADE`; preserve existing tenant_id nullability; `audit_logs.tenant_id` stays nullable for platform-level events; preserve D-033 IP privacy; tenant IDs are immutable by application design; the application-level tenant-scoped audit NULL guard stays outside DB-002. This does not approve the whole DATABASE-DESIGN document (global status remains `proposed`), does not authorize Prisma schema changes, migration generation/application, or production database changes, and does not alter D-009, D-032, D-033, D-034, or KI-013. | Database/Security |
| D-036 | Founder 2026-12-18 | TASK-DB-002 technical validation authorization | Founder explicitly authorized Gate 2 technical validation for TASK-DB-002: temporary Prisma schema validation; temporary migration generation and SQL inspection; disposable database migration replay and upgrade testing; PostgreSQL integrity and referential-action tests; NOT VALID and VALIDATE behavior tests; Prisma drift checks; disposable rollback testing; and independent QA and Reviewer assessments. This was validation in isolated temporary environments only. The development database was excluded. No active Prisma schema or repository migration was authorized for modification, and no production or development migration application was authorized. D-036 does not authorize Gate 3 implementation. | Database/Security |
| D-037 | Founder 2026-12-18 | TASK-DB-002 Gate 3 implementation authorization | Founder authorized Gate 3 implementation of the eight tenant FKs approved under D-035 and technically validated under D-036: active Prisma schema modification; Prisma Client regeneration; creation of the two repository migrations; application source/test changes strictly required for DB-002 acceptance; disposable database testing; development database migration application only after all pre-application gates passed; build, typecheck, integration and regression testing; documentation and task-state updates; and independent QA and Reviewer assessments. Explicitly not authorized: production database migration application; unrelated schema redesign; additional tenant hardening outside DB-002; RLS; the application-level audit NULL guard; KI-013 implementation or reassignment; unrelated seed, API, UI or business-logic changes; dependency upgrades unless separately justified; commit or push. | Database/Security |
| D-038 | Founder 2026-12-19 | SYS-001 identity baseline | SYS-001 uses Option B: the authentication identity is `(tenant_id, normalized_email)`; `company_code` is the canonical login identifier and is mandatory for web, mobile, and API; the same normalized email may exist in several tenants as independent accounts; per-tenant email uniqueness is retained. Multi-tenant employment is supported through separate per-tenant accounts. This does not by itself amend D-019; a separate D-019 amendment is required. | Security/Architecture |
| D-039 | Founder 2026-12-19 | Lockout architecture | Account-wide lockout uses FF-05 Option A: attempts 1–5 are password-evaluated; attempts 6–10 are counted and rejected with `429 AUTH_RATE_LIMITED`; the 10th sets a 15-minute lockout. The numeric thresholds in AUTH-P-11 are unchanged; "10 failures" is read as the 10th counted attempt. | Security |
| D-040 | Founder 2026-12-19 | Company-code lifecycle | `company_code` is the canonical authentication identifier and immutable. Display name and URL slug are separate and may change. Aliases, if any, are input-only and mapped to the canonical value before any lookup or lockout key. A rename without mapping is a new identity. | Security/Data |
| D-041 | Founder 2026-12-19 | Email normalization/enforcement | `users.email` is `text`; every write and lookup uses one normalization (trim, NFC, IDNA domain, lowercase local-part comparison); tenant-scoped uniqueness is enforced by a functional unique index `(tenant_id, lower(email))` instead of `citext`. | Security/Data |
| D-042 | Founder 2026-12-19 | SYS-001 schema scope | TASK-SYS-001 owns `tenants.status`, `auth_attempts` (platform security table with a TEN-P-02 registry exemption), and the KI-013 session fields. Migrations A (session integrity), B (tenant status), and C (auth attempts) are separate and independently reviewable. | Architecture/Data |
| D-043 | Founder 2026-12-19 | Authentication dependencies | Approved for implementation: `@node-rs/argon2`, `@nestjs/jwt`; dev-only `supertest`, `@nestjs/testing`. `@nestjs/throttler` is not used. | Technical |
| D-044 | Founder 2026-12-19 | Session retention/cleanup | Session rows are retained until `absolute_expires_at + 30 days`; SYS-001 owns the CLI cleanup logic, an external scheduler invokes it, and SYS-004 owns audit retention. | Security/Operations |
| D-045 | Founder 2026-12-19 | Within-tenant lockout DoS handling | Within-tenant account-lockout DoS is handled by a `user:manage` admin unlock endpoint with audit and monitoring; the 15-minute lock remains. This does not weaken account-wide lockout. | Security |
| D-046 | Founder 2026-12-19 | IP throttling policy | The IP failed-attempt cap remains AUTH-P-11 (20/15 min); a coarse pre-verification request cap defaults to 100/15 min (configurable, reviewed after load testing); IPv6 buckets aggregate by `/64`; IP controls never create, reset, or split account lockout. | Security |
| D-047 | Founder 2026-12-19 | Timing-equivalence protocol | R2 is tested with TOST on paired log-latency with a pre-specified ratio margin; the `±5 ms` median-difference margin is provisional until pilot evidence and founder confirmation. No margin is validated. | Security/Quality |
| D-048 | Founder 2026-12-19 | MVP implementation authorization | Authorizes staged MVP implementation after the final reconciliation is verified, within MVP scope and the agreed security gates. It does not approve production deployment. | Delivery |
| D-049 | Founder 2026-12-20 | D-019 Amendment V4 approval | Founder granted final approval to D-019 Amendment V4 ([[SYS001-D019-AMENDMENT-PROPOSAL-V4]]). Login requires the canonical, immutable `company_code` for Web, Mobile, and API; missing → `400 COMPANY_CODE_REQUIRED`; malformed company code → `400 BAD_REQUEST`; malformed email and other request-shape failures → `422 VALIDATION_FAILED`; tenant resolution never searches across tenants. `AUTH_ATTEMPT_IN_PROGRESS` remains proposed/pending registration (M5). M2 and M3 remain open and separate. This amends D-019; the original D-019 text is preserved above as history. | Security/Architecture |
| D-050 | Founder 2026-12-21 | Explicit authentication transport selector | Authentication transport is selected explicitly with `X-Auth-Transport: web | mobile | api`. Web uses the ADR-004 HttpOnly refresh cookie with CSRF defense (Origin/Referer validation plus double-submit `X-CSRF-Token`); mobile and API use the JSON token body. Missing or unsupported values are rejected with `400 BAD_REQUEST`, and conflicting credential sources (cookie and body) are rejected. Transport is never inferred from User-Agent or Origin, and the header selects transport only; it is never a trusted security identity. Web refresh tokens are never returned in JSON. | Security/Architecture |
| D-051 | Founder 2026-12-21 | M3 disposition: auth-attempt tenant FKs | Approves `tenant_id` foreign keys on `auth_attempts` and `auth_attempt_events`, extending the D-035 eight-FK baseline specifically for these two platform security tables. `tenant_id` remains nullable where tenant resolution has not succeeded; the TEN-P-02 registry exception is preserved and documented. Canonical identity, the HMAC identity key, account-wide lockout semantics, atomic counters, transaction ordering, retention/cleanup, cross-instance consistency, and fail-closed behavior follow Amendment V4 and ADR-004. Migration C is authorized as a separate reviewable migration. | Security/Architecture/Data |
| D-052 | Founder 2026-12-21 | M2 closure and M5 registration | Closes M2 by correcting the stale note that the auth tables carry no `tenant_id` (they carry nullable tenant-scoped `tenant_id` under D-051; the HMAC identity key remains separate). Registers `AUTH_ATTEMPT_IN_PROGRESS` as HTTP 409 in the API-CONTRACT registry and OpenAPI per its proposed contract. No other error code is added. | Security/Documentation |
| D-053 | Founder 2026-12-21 | Authentication identity-key management | Auth-attempt identity keys use HMAC-SHA-256 with a dedicated secret of at least 256 bits from a CSPRNG, never reusing JWT signing secrets. Keys are injected through versioned environment configuration (`AUTH_IDENTITY_KEYS`, `AUTH_IDENTITY_KEY_ACTIVE_VERSION`) backed by deployment secret management; environments use independent secrets; startup validation fails closed on missing, invalid, or inconsistent configuration with no insecure fallback. Rotation preserves prior key versions for the lockout/retention period, never resets an existing budget, and must not create independent budgets per key version. Retired keys are removed only after their security state expires or is reconciled. No secret is committed; configuration is documented with placeholders only. | Security/Architecture |
| D-054 | Founder 2026-12-21 | PostgreSQL-backed IP throttling | PostgreSQL is the durable persistence backend for D-046 IP throttling for the MVP; Redis and other infrastructure are not introduced. The implementation uses a keyed HMAC of the IPv6 `/64` (or IPv4) bucket, atomic counters, the approved 15-minute windows and limits, cross-instance consistency, and correct `Retry-After`; it remains independent of account-wide lockout. Trusted-proxy handling stays disabled by default until deployment infrastructure is explicitly configured. Technical table/index details are implementation choices that do not change the approved security policy. | Security/Data |
| D-055 | Founder 2026-12-22 | Attendance timezone resolution (OQ-ATT-05) | Attendance resolves the IANA timezone as work-location timezone → tenant timezone → UTC. Timestamps are stored as UTC `TIMESTAMPTZ`; the resolved zone is used only for local attendance dates and schedule interpretation. No hardcoded Asia/Jakarta or UTC+7. | Architecture/Data |
| D-056 | Founder 2026-12-22 | Attendance timestamp authority (OQ-ATT-07) | Server-generated UTC timestamps are authoritative for online attendance events. Client-provided timestamps never override them; if a contract requires a client timestamp it is retained only as separate metadata. No offline or backdated attendance policy is introduced. | Architecture/Security |
| D-057 | Founder 2026-12-29 | AUTH-P-10 deterministic refresh successor | Approves the Batch 3C.1c successor design. A dedicated versioned 256-bit key ring and HMAC-SHA-256 bind the committed derivation context. Credential storage remains hash-only. The migration adds one nullable positive successor key-version column. Keep the existing 30-second grace and immutable 30-day family cap. Eligible retries return the same immediate successor without an additional rotation or lifetime extension. Temporary key unavailability returns `503 AUTH_REFRESH_UNAVAILABLE` and preserves credentials and sessions. An unrecoverable legacy successor or confirmed integrity failure requires reauthentication for the affected family. See [[AUTHENTICATION-ARCHITECTURE#Successor derivation and recovery]]. | Security/Architecture/Data |
| D-058 | Founder 2026-12-29 | D-031 Manager self-list clarification | Manager may list only the employee record linked to their own principal through the existing `employee:read:own` permission. Filters and pagination further constrain this scope. Direct-report detail continues to use `employee:read:team`. Direct-report listing remains outside MVP. This amends the list restriction in D-031. | Product/Security |

Detailed business rules live in [[BRD-ATTENDANCE]], [[BRD-LEAVE]], and the SRS documents once authored. Canonical technical design lives in `docs/03-architecture/`.

## Decision status summary

- **Approved:** D-001 (project brief), D-004 through D-058 (founder; D-017 to D-024 approved 2026-12-17; D-025 to D-037 approved 2026-12-18; D-038 to D-048 approved 2026-12-19; D-049 approved 2026-12-20; D-050 to D-054 approved 2026-12-21; D-055 to D-056 approved 2026-12-22; D-057 to D-058 approved 2026-12-29).
- **Confirmed 2026-12-17:** D-002 (see D-020), D-003 (see D-021); reconfirmed 2026-12-18 by D-028.
- **Deferred:** see below.

## Controlled demo release approval

On 2026-12-30 the founder approved the controlled MVP demo RC subject to final CI. The gate passed for `f903d93f8d6d9d3178717bf8ac6eb8c5af27610e` in [Actions run 52705393261](https://github.com/alvinyusuf/neo-hris/actions/runs/52705393261). The founder accepted dashboard KI-020 closure, physical Android 7/7, the synthetic journey 7/7, local QA TLS controls and zero open Critical/High findings in the controlled-demo scope. The four existing BLOCKED scenarios retain their dispositions. Production TLS, hosted logging, refresh audit policy, anonymous audit attribution and D-057 rollout prerequisites remain outside this approval. See [[TASK-QA-001#Founder acceptance and final CI gate]].

## Deferred decisions

| Item | Reason | Revisit when |
|---|---|---|
| Final Basic/Pro package split and pricing | Not needed for the demo | Commercial planning |
| Self-hosted licensing and support model | Post-demo commercial concern | After demo |
| Payroll scope and detailed rules | Outside MVP | Product expansion |
| First fingerprint hardware integration | Outside MVP; GPS is the first adapter | After MVP |
| Half-day leave (D-016) | Adds day-counting and balance complexity | After MVP |
| PostgreSQL RLS | Hardening, not required for MVP | Before commercial multi-tenant rollout |
| Redis/BullMQ and object storage | Not needed until notifications, jobs, or document upload | When those features start |
| Hosted VPS and hosting cost | Deferred until the vertical slice is ready | Before hosted demo |
| Production legal/compliance verification | Requires HR/legal expertise | Before commercial deployment |

## Demo assumptions and limitations

- The numeric demo values (12 leave days, 100 m radius, 50 m accuracy threshold, 15-minute grace) are configuration for the demo, not universal legal policy.
- Indonesian statutory references in [[HRIS-basic-knowledge]] §14 require expert HR/legal verification before being treated as compliance.
- The MVP has four fixed roles; Super Admin is a platform-level role deferred from the demo.
- No application source code exists at the time of this register update; these are documentation decisions, not implementation evidence.
- The `mobile-engineer` agent definition is added to `.opencode/agents/`, but a running harness session may not load it until it is restarted.

## Open decisions

Status 2026-12-17: attendance and leave business rules are addressed by D-006 and D-007. The remaining items are deferred or still open.

- [ ] Confirm final Basic/Pro package split and pricing. (Deferred)
- [ ] Confirm self-hosted licensing and support model. (Deferred)
- [ ] Define payroll scope and detailed rules (outside MVP). (Deferred)
- [ ] Select first fingerprint hardware integration (outside MVP). (Deferred)
- [x] Confirm detailed attendance and leave business rules before implementation. → D-006, D-007
- [x] Decide account-creation authority (OQ-EMP-05): HR Admin demo flow vs `user:manage` Company Admin. → D-029 (`user:provision`, Employee role only).
- [x] Decide EMP status-transition matrix and Manager list-vs-detail scope (OQ-EMP-04, OQ-EMP-12). → D-030 (deferred), D-031 as clarified by D-058 (self-list and direct-report detail).

Use [[TEMPLATE-ADR]] for technical decisions and update this register with links.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-17 | Recorded founder-approved initialization decisions D-004 to D-016; marked attendance/leave rules addressed; documented deferred items, demo assumptions, and limitations. | orchestrator |
| 2026-12-17 | Registered founder approvals FD-01 to FD-08 as D-017 to D-024; confirmed D-002/D-003 via D-020/D-021. | orchestrator |
| 2026-12-18 | Registered founder approvals D-025 to D-028: four-role reconfirmation, 365-day configurable audit retention (AUD-P-04), first vertical slice, and development architecture reconfirmation. | orchestrator |
| 2026-12-18 | Registered founder approvals D-029 to D-033: `user:provision` account provisioning, Slice 1 lifecycle scope, Manager detail-only visibility, SYS technical defaults baseline, and IP-privacy reconciliation. | orchestrator |
| 2026-12-18 | Registered founder approval D-034: self-service password change revokes all other session families while preserving the current session. | orchestrator |
| 2026-12-18 | Registered founder approval D-035: narrow tenant referential-integrity baseline for TASK-DB-002 only (DATABASE-DESIGN §7/§4.4); global document status remains `proposed`. | orchestrator |
| 2026-12-18 | Registered founder approval D-036: Gate 2 technical validation authorization for TASK-DB-002 in isolated disposable environments only; development database excluded; no active schema/migration modification and no Gate 3 implementation. | orchestrator |
| 2026-12-18 | Registered founder approval D-037: TASK-DB-002 Gate 3 implementation authorization (schema, two migrations, required tests, gated development-DB application); production, RLS, audit-NULL guard, KI-013, unrelated changes, commit/push excluded. | orchestrator |
| 2026-12-19 | Registered founder approvals D-038 to D-048: SYS-001 identity baseline, lockout Option A, company-code lifecycle, email normalization/enforcement, SYS-001 schema scope, auth dependencies, session retention, lockout DoS handling, IP throttling policy, timing-equivalence protocol, and MVP implementation authorization. D-019 remains unmodified pending a separate amendment. | orchestrator |
| 2026-12-20 | Registered founder final approval of D-019 Amendment V4 as D-049: mandatory canonical `company_code` for Web/Mobile/API, approved 400/422 login mappings, no cross-tenant email search. `AUTH_ATTEMPT_IN_PROGRESS` remains proposed/pending registration; M2 and M3 remain open and separate. | orchestrator |
| 2026-12-21 | Registered founder decisions D-050 (explicit `X-Auth-Transport` selector; web cookie + CSRF, mobile/API body), D-051 (tenant_id FKs on `auth_attempts`/`auth_attempt_events`, extending D-035; Migration C authorized), and D-052 (M2 stale-note closure; `AUTH_ATTEMPT_IN_PROGRESS` registered as 409). | orchestrator |
| 2026-12-21 | Registered D-053 (versioned HMAC identity-key management with fail-closed configuration and rotation that preserves lockout budgets) and D-054 (PostgreSQL-backed D-046 IP throttling; no Redis). | orchestrator |
| 2026-12-22 | Registered D-055 (attendance timezone fallback: work location → tenant → UTC) and D-056 (server-generated UTC timestamps are authoritative). | orchestrator |
| 2026-12-29 | Registered D-057 (AUTH-P-10 successor recovery) and D-058 (D-031 Manager self-list clarification). | orchestrator |
| 2026-12-30 | Recorded founder approval for the controlled MVP demo RC after its exact-SHA CI gate. | orchestrator |
