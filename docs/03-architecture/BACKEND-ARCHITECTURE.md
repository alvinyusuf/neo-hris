---
id: ARCH-BACKEND-001
type: system-design
status: proposed
owner: BE
created: 2026-12-17
updated: 2026-12-30
tags: [hris, backend, nestjs, prisma, architecture]
---

# System Design — Backend Architecture (NestJS)

> Status: **proposed**. This document translates founder-approved decisions into a backend implementation design. It is not an implementation contract until reviewed and approved. Details that depend on the final [[API-CONTRACT]] or [[DATABASE-DESIGN]] are marked **TODO**. No application code exists yet; nothing here is implementation evidence.

## 1. Context and scope

### 1.1 Purpose

Define how the Neora backend is structured and how it enforces the approved security, tenant-isolation, attendance, and leave behaviors. The backend is a NestJS modular monolith on PostgreSQL with Prisma, serving the Next.js web app and the Flutter ESS app through an OpenAPI contract.

### 1.2 In scope

- Backend module boundaries and dependency direction.
- Request lifecycle, authentication, authorization, and principal/tenant context.
- Tenant isolation in application code and database constraints.
- Attendance and leave domain implementation rules.
- Validation, error handling, OpenAPI generation, audit logging.
- Seed/demo data approach and backend test layers.

### 1.3 Out of scope

- Flutter/ESS mobile implementation (owned by the mobile engineer; see [[HRIS-MVP-demo]] Annex A.4).
- Next.js web implementation.
- Final endpoint paths, DTO field names, error-code strings, and Prisma schema (owned by [[API-CONTRACT]] and [[DATABASE-DESIGN]]).
- Payroll and HR Administration (outside MVP).

### 1.4 Source of truth

Requirements come from [[HRIS-MVP-demo]] (approved scope, Annex A), [[SRS-ATTENDANCE]], [[SRS-LEAVE]], and [[PERMISSION-MATRIX]]. Binding decisions are in [[DECISION-REGISTER]]. This document does not redefine business rules; where it restates a rule it is a summary and the source document wins.

## 2. Requirements and constraints

### 2.1 Approved decisions applied

| Decision | Application in this design |
|---|---|
| D-005 MVP roles | Four roles: Company Admin, HR Admin, Manager, Employee. Authorization is permission-based, not role-name-based, so roles remain configurable. Super Admin is not in the MVP. |
| D-006 Attendance | IANA timezone per work location; UTC storage; tenant default schedule with per-location override; 100 m GPS radius; 50 m accuracy quality gate that does **not** extend the radius; 15-minute grace; idempotency key; online-only; reject clock-in when location permission is denied; append-only events; daily summary uses first clock-in and last clock-out. All values configurable. |
| D-007 Leave | Annual entitlement 12 days (demo configuration); annual grant; calendar leave year; no carry-over; weekends and public holidays excluded; balance deducted at approval; pending requests count toward available-balance validation; overlapping requests rejected; insufficient balance rejected; half-day deferred; pending cancellation allowed; approved cancellation through HR/Admin with audit; manager fallback is HR Admin. |
| D-008 Authentication | Short-lived JWT access token plus rotating refresh token; hashed refresh tokens with reuse detection; session revocation; secure httpOnly cookie for web; secure storage for Flutter; Argon2id password hashing. |
| D-009 Tenant isolation | Shared schema with `tenant_id` enforced through a Prisma extension; tenant identity only from the authenticated principal; clients may not set tenant context; isolation on all tenant-scoped queries; cross-tenant relations rejected; raw SQL must respect isolation; mandatory negative integration tests. PostgreSQL RLS may be added later as hardening. |
| D-011 Deployment | Docker Compose with PostgreSQL locally; hosted demo target; HTTPS mandatory for physical-device GPS testing. |
| D-014 Password reset | Admin-assisted reset issues a temporary password and forces a password change at next login. |
| D-015 Access scope | Managers access direct reports only; Company Admin has company-level administrative access. Separation of duties and no self-approval. |
| D-016 Half-day leave | Deferred; the backend rejects half-day requests in the MVP. |
| D-017 Temporary password delivery | Admin supplies the temporary password; server validates policy, stores only an Argon2id hash, revokes all sessions, sets `must_change_password`, returns 204, and never returns or logs the plaintext. |
| D-018 Pending leave reservation | PENDING reserves available balance; rejection and pending cancellation release the reservation exactly once via an idempotent ledger without changing used balance. |
| D-019 Tenant login resolution | Login uses company code + email + password. Canonical company code is mandatory for Web, Mobile, and API (D-019 Amendment V4 approved 2026-12-20, D-049); the tenant is resolved from it and the email is never searched across tenants. No tenant disclosure in errors. |
| D-022 Password policy | Minimum 12 characters, passphrases allowed, no composition rules, Argon2id, rate limiting, no forced periodic expiry. |
| D-023 Location data retention | Configurable retention (demo 90 days) with a documented purge strategy; precise location separated from attendance business facts where feasible. |
| D-024 Approved leave cancellation | HR Admin or authorized Company Admin cancels approved leave; only unused days returned exactly once with ledger and audit. |
| D-026 Audit retention | 365-day configurable demo retention for audit logs; production retention requires legal/regulatory verification; no universal compliance claimed (§8.10). |
| D-029 Employee account provisioning | A dedicated `user:provision` permission lets HR Admin provision an Employee login for an existing employee, assigning only the Employee role. Other roles are rejected (`403`). HR Admin does not get `user:manage`; Company Admin retains full user/role management. Tenant-scoped and audited (§4.2, §8.7). |
| D-030 Employee lifecycle scope | Slice 1 implements basic employee creation and profile management only. Complex status-transition and rehire rules are deferred (OQ-EMP-04); the backend must not encode them (§5.6.3). |
| D-031 Manager employee visibility | D-058 permits Manager self-list via `employee:read:own`; D-031 retains direct-report detail via `employee:read:team` (§5.6.8). |
| D-032 SYS technical defaults | ADR-004 defaults are the approved MVP baseline and stay configurable; Argon2id must be benchmarked before production; a production security review is mandatory (§8.8). |
| D-033 IP privacy | Raw IP addresses are never persisted. Audit and sessions store a keyed HMAC-SHA-256 `ip_hash`; the session IP column is reconciled to `ip_hash` (KI-008) (§8.10). |

### 2.2 Technical constraints

- **Modular monolith**, one deployable API; no microservices without a documented decision ([[SYSTEM-ARCHITECTURE]]).
- NestJS, PostgreSQL, Prisma; TypeScript shared only between API and web, never with Flutter.
- Business rules live in domain/service layers, not controllers or UI.
- Multi-write business operations (notably leave approval) are transactional.
- Never trust tenant IDs, role claims, coordinates-as-claimed, or distances supplied by clients.
- Do not log credentials, tokens, precise coordinates, or unnecessary personal data.

### 2.3 Module dependency direction

The dependency direction is fixed by [[HRIS-basic-knowledge#5. Prinsip Modularitas]]:

| Module | Depends on |
|---|---|
| `SYS` | none (core) |
| `ORG` | `SYS` |
| `EMP` | `SYS`, `ORG` |
| `ATT` | `EMP` |
| `LEV` | `EMP` |
| `RPT` | `EMP` (optional `ATT`, `LEV`) |
| `ESS` | `EMP` (optional `ATT`, `LEV`) |

`SYS`, `ORG`, and `EMP` are core and always active. `ESS` is a facade over employee-facing capabilities, not a data-owning module. Dependencies are acyclic; a lower module never imports a higher one.

## 3. Component/module boundaries

### 3.1 NestJS module layout

Repository structure follows [[HRIS-basic-knowledge#9. Tech Stack]] (`apps/api`, `apps/web`, `apps/mobile`, `packages/shared`). Backend internals:

```
apps/api/
  prisma/
    schema.prisma
    migrations/
    seed/
  src/
    main.ts
    app.module.ts
    modules/
      sys/        # identity, users, roles, permissions, account provisioning (user:provision), tenant/company settings, auth
      org/        # departments, positions, work locations, schedules
      emp/        # employees, emergency contacts
      att/        # attendance events, daily summary
      lev/        # leave types, balances, requests, holidays
      rpt/        # dashboard/reporting (read-only composition)
      ess/        # employee self-service facade
    shared/       # shared kernel
    infrastructure/
```

Each owning module contains, as applicable: `*.module.ts`, `*.controller.ts`, `*.service.ts` (application service), `domain/` (entities, policies, value objects), `repository/` (Prisma access), `dto/`, and `contracts/` (public types other modules may use).

### 3.2 Shared kernel

`src/shared` holds only cross-cutting, dependency-free primitives:

- Prisma module and the tenant-scoped client provider.
- Principal model and tenant context (AsyncLocalStorage).
- Authentication/authorization primitives (guards, decorators, permission metadata).
- Error envelope, error codes registry (final codes TODO in [[API-CONTRACT]]), exception filters.
- Audit logging interface.
- Configuration access (typed config, no hardcoded policy values).
- Clock abstraction (server time is authoritative).
- Pagination and common validation utilities.

The shared kernel must not import a feature module. Feature modules may import the shared kernel.

### 3.3 Boundary enforcement

- **No cross-module table writes.** A module may read/write only its own tables (and tables it owns through the shared kernel). Other modules are reached through an exported module service or an explicit contract type.
- Public surface: each module exports a narrow `*.public.ts` / `contracts` API. Repositories, Prisma models, and domain internals are not exported.
- `ESS` and `RPT` orchestrate via public services; they own no tenant tables of their own beyond what data design assigns.
- Enforcement: ESLint `no-restricted-imports` (or an equivalent dependency-boundary check) plus review checklist. Adding a tool is a normal dev dependency, but the exact tool is **TODO** pending team approval.
- Prisma models are grouped by owning module; a schema review must confirm no module reaches into another module's models outside its public service.

### 3.4 ESS facade

`ESS` composes `EMP`, `ATT`, and `LEV` for the employee experience. It must not duplicate domain rules: clock validation stays in `ATT`, leave balance and approval rules stay in `LEV`, employee self-lookup stays in `EMP`. `ESS` applies only presentation shaping and self-scope resolution from the principal.

## 4. Runtime flow

### 4.1 Request lifecycle

1. HTTP request enters the Nest pipeline.
2. **Global authentication guard** (default-deny) validates the access token, loads the session and principal, rejects revoked sessions or inactive users, and populates the principal/tenant context.
3. `@Public` marks the few unauthenticated routes (login, refresh, health). Everything else requires authentication.
4. **Permission guard** checks `@RequirePermissions(...)` metadata against the principal's effective permission set.
5. **Validation pipe** validates DTOs (whitelist, forbid unknown properties, transform primitives). Reject `tenant_id` and similar client-supplied context fields.
6. Controller maps input to an application-service call; it contains no business rules.
7. Application service performs domain rules and **object-level authorization** (ownership, manager-of-direct-report, self-approval, status).
8. Repository access goes through the tenant-scoped Prisma client (section 8).
9. The response is shaped by the response serializer; errors pass through the global exception filter into the standard envelope.

### 4.2 Authentication flows

**Login (D-019)**
Request fields: mandatory `company_code`, `email`, and `password`. There is no client-supplied `tenant_id`; tenant context is resolved server-side from the canonical company code during login, before authentication succeeds. Missing `company_code` returns `400 COMPANY_CODE_REQUIRED`; a malformed company code returns `400 BAD_REQUEST`; a malformed email returns `422 VALIDATION_FAILED` (D-049).

1. Resolve the tenant from the canonical `company_code` (D-040: immutable stored value; aliases mapped before lookup). Then match the normalized email within that tenant only. Email-only resolution and cross-tenant email search are prohibited; an unknown code or email returns the generic credential error (do not list or hint at tenants).
2. Validate credentials with Argon2id verification against the stored hash; perform dummy-hash timing equalization when the user is not found.
3. Reject inactive/deactivated users or tenants.
4. Authentication errors are generic and identical whether the tenant, user, or password is wrong: the response never discloses tenant existence, tenant membership, or which factor failed.
5. If the account has a forced password change (admin reset, D-017), issue only a restricted token/session that can reach the change-password operation; no normal permissions.
6. Otherwise create a session and issue a short-lived access token plus a rotating refresh token.
7. Web refresh token is delivered in a secure, httpOnly cookie; Flutter receives it through the defined API contract and stores it in secure storage.

Password policy (D-022): minimum 12 characters, passphrases supported, no mandatory composition rules, Argon2id hashing, authentication rate limiting, and no forced periodic expiration in the MVP. The only forced change is after an admin reset. Token lifetimes, cookie attributes, and rate-limit thresholds are set by the SYS parameter baseline in §8.8; the upstream [[AUTHENTICATION-ARCHITECTURE]] and [[SECURITY-DESIGN]] open items are reconciled there.

**Password error mapping (final).**
- A password-policy violation returns `400` with `AUTH_PASSWORD_POLICY` ([[API-CONTRACT#7. Error semantics]]): too short, disallowed/weak value, reused password, or a temporary password that fails D-022. This applies to password set/change, admin reset, and account provisioning.
- `422 VALIDATION_FAILED` is reserved for non-policy request validation only: missing or unknown field, wrong type/format, or confirmation mismatch (for example `new_password` ≠ `confirm_password`).
- A policy violation is never reported as `422`, and a schema error is never reported as `400 AUTH_PASSWORD_POLICY`.

**Refresh (rotation)**
1. Validate the refresh token by hash against the session record.
2. Refuse when the family's immutable `absolute_expires_at` has passed, regardless of the sliding expiry (`401 AUTH_SESSION_REVOKED`; re-login required).
3. `sid` is the refresh-token **family id** (`sessions.family_id`) and is stable across rotation: it identifies the session family, not an individual row. `replaced_by_session_id` chains each rotated row to its successor.
4. Detect reuse: a rotated/revoked token presented again revokes the session family and raises an audit security event.
5. Insert a successor row (same `family_id`, same `absolute_expires_at`), set the predecessor's `replaced_by_session_id` and `rotated_at`, store only the new token hash, and issue a new short-lived access token.

**Session-row retention.** Cleanup never deletes the family anchor before `absolute_expires_at`. Expired/revoked rows may be purged afterward subject to audit needs; the exact retention period for revoked/expired rows is open.

**Logout / revocation**
- Revoke the current session (or all sessions for admin reset/deactivation). Access tokens are short-lived; the guard checks session validity so revocation takes effect on the next request.

**Admin reset (D-017)**
- Endpoint: `POST /users/{userId}/password-reset`, body `{ temporary_password, reason? }`, guarded by `user:manage`.
- The administrator supplies the temporary password; the server validates it against the password policy (D-022), stores only its Argon2id hash, sets `must_change_password = true`, and revokes all sessions for that user. A policy violation is `400 AUTH_PASSWORD_POLICY` (not `422`); only malformed/missing fields are `422 VALIDATION_FAILED`.
- Response is `204 No Content`: the temporary password is never echoed in the response and never written to logs, audit payloads, or error details. The administrator communicates it out-of-band; email delivery is deferred.
- Next login only allows changing the password. Session revocation is effective immediately because the guard checks session validity on every request.

**Self-service password change (D-034)**
- Endpoint is SYS-owned and authenticated (final path owned by [[API-CONTRACT]]); the user supplies the current password plus the new password (and confirmation).
- Password-policy violations return `400 AUTH_PASSWORD_POLICY`; non-policy request errors (missing/unknown field, wrong type, confirmation mismatch) return `422 VALIDATION_FAILED` (§4.2 password error mapping).
- On success: revoke **all other active session families** of the user, preserve the current authenticated family, and keep the current session usable. Other devices can no longer authenticate or refresh; their refresh attempts fail with `401 AUTH_SESSION_REVOKED`.
- Audit `auth.password.changed` plus the revocations (count and reason), never passwords, tokens, hashes, or secrets.

**Employee account provisioning (D-029)**
- Final endpoint: `POST /employees/{id}/account` ([[API-CONTRACT]]). It is **SYS-owned** and guarded by `user:provision`; the employee path only identifies the target record, and EMP does not write `users` (§3.3).
- Request fields: `email`, `temporary_password`, and optional `role` (default `EMPLOYEE`). Only `EMPLOYEE` is accepted; any other role value is rejected with `403 AUTH_FORBIDDEN` rather than a schema error ([[API-CONTRACT]] `EmployeeAccountProvisionInput`).
- Caller: **HR Admin only** through `user:provision`. The endpoint always creates an `EMPLOYEE` account for an existing employee in the same tenant. HR Admin never receives `user:manage`. **Company Admin does not call this endpoint**: Company Admin keeps full user/role management through `user:manage` on separate user-administration surfaces (not this endpoint; those surfaces are not necessarily in Slice 1).
- Response: `201 Created` with the created account summary (id, email, role, employee id); the temporary password is never returned.
- The service sets `users.employee_id` to the target employee, enforces the partial unique (one account per employee → `409 EMP_USER_ALREADY_LINKED`), validates the password against D-022 (violation → `400 AUTH_PASSWORD_POLICY`), sets `must_change_password`, and never returns or logs the plaintext (D-017).
- Tenant comes from the principal context; a target employee from another tenant resolves as `404` on the path resource.
- Audited as `user.provisioned` with actor from the principal, target employee/user ids, assigned role, and outcome; no password or token is recorded (§8.7, §8.10).

Token lifetimes, cookie attributes, CSRF defense, and rate-limit thresholds are specified in the SYS parameter baseline (§8.8); the pending [[SECURITY-DESIGN]] and [[AUTHENTICATION-ARCHITECTURE]] open items are listed in §12.5.

### 4.3 Principal and tenant context

The authenticated principal carries at minimum: user id, tenant id, employee id (when linked), role/permission claims or a reference to load them, and session id. Tenant context is set **only** by the authentication guard into AsyncLocalStorage, never from a request body, query, or header. Downstream services read the context; they do not accept tenant as an argument from controllers.

### 4.4 Immediate effect of role changes and deactivation

- The guard verifies the session is not revoked and the user is active on every request.
- Permission changes bump a server-side version/security stamp; the guard compares the token's version with the current value and rejects stale tokens.
- Deactivation revokes sessions. Short access-token lifetime bounds worst-case exposure, and the session check closes the remaining gap.
- Exact cache/TTL strategy is **TODO**; the invariant is that a deactivated user or downgraded role cannot continue acting on a stale token.

## 5. Data flow and domain behavior

### 5.1 Tenant-scoped data flow (D-009)

1. Guard resolves the principal and writes `{ tenantId, userId, employeeId, permissions }` into AsyncLocalStorage.
2. The Prisma client is extended with a tenant guard (section 8.1). Every tenant-owned query is filtered/injected with the context tenant.
3. Composite foreign keys include `tenant_id`, so the database rejects a relation that would cross tenants.
4. Repositories never accept a tenant argument from a DTO; they read the context.
5. Raw SQL is exceptional and must pass an explicit tenant parameter under the policy in section 8.3.

### 5.2 Attendance domain (D-006)

**Provider abstraction.** `ATT` depends on an `AttendanceProvider` interface. The GPS adapter is the first implementation. The interface normalizes a clock submission into a provider result (capture time, source, evidence) that `ATT` validates. Attribute-level shape is **TODO** pending [[API-CONTRACT]] and the attendance data design. Fingerprint/QR adapters are future implementations and must not change `ATT` domain logic ([[HRIS-basic-knowledge#13. Metode Absensi]]).

**GPS validation.**
- Coordinates and accuracy come from the device but are untrusted input; they are validated for range and plausibility.
- The server resolves the employee's work location through `EMP`. **Work-location policy fields are owned by `work_locations`** (coordinates, `radius_m`, IANA `timezone`, `work_start_time`/`work_end_time` override) and tenant defaults (`late_grace_minutes`, `gps_accuracy_threshold_m`) are read through `EMP`; `ATT` consumes them but does not redefine or duplicate them. All values are configurable, never hardcoded (D-006).
- **Haversine is computed server-side.** The client-reported distance is never trusted.
- **Radius:** accept only when the computed distance is within the configured radius (100 m demo). Boundary inclusivity/exclusivity is **TODO** (OQ-ATT-03).
- **Accuracy quality gate:** reject when reported accuracy exceeds the configured threshold (50 m demo). This check is independent and **must not** widen the radius (never `radius + accuracy`). A reading that is accurate but outside the radius is rejected for distance; a reading inside the radius but inaccurate is rejected for accuracy.
- Location permission denied → reject clock-in (no event).
- Online-only: no offline queue. The server timestamp is authoritative (OQ-ATT-07 proposed server time).

**Idempotency.**
- The client supplies an idempotency key. It is unique per tenant/employee (exact scope **TODO**).
- A duplicate submission returns the previously stored result without creating a new event. A unique database constraint plus conflict handling prevents races; do not rely on a read-then-write check alone.

**Append-only events.**
- `attendance_events` are insert-only. The application exposes no update/delete operations. Database-level enforcement (privileges or trigger) is a defense-in-depth proposal for [[DATABASE-DESIGN]].
- Each event stores UTC timestamp, employee, tenant, type (IN/OUT), source, work location, coordinates/accuracy (personal data), idempotency key, and creation time.

**Daily summary.**
- `attendance_days` is derived from events: first clock-in and last clock-out for the employee's local date.
- Lateness: a clock-in after schedule start + 15-minute grace is late; within grace is not late. Schedule comes from the tenant default or the work-location override.
- Summary update happens in the same transaction as the event insert (or is safely idempotent) to avoid divergence. Exact strategy **TODO** in [[DATABASE-DESIGN]].

**Time.**
- All timestamps stored in UTC. Display and date bucketing use the work location's IANA timezone.
- Missing timezone or employee moving between locations is **TODO** (OQ-ATT-05).

**Access.**
- Employee: clock and read own history only.
- HR Admin: read tenant-wide events and summary.
- Company Admin: manage configuration per [[PERMISSION-MATRIX]].
- Manager: self-service only; team attendance view is not MVP.

### 5.3 Leave domain (D-007)

**Statuses:** `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`. Allowed transitions are exactly those in [[SRS-LEAVE#9.1 Siklus status pengajuan]]; `REJECTED` and `CANCELLED` are final.

**Submission (PENDING).**
1. Validate range (`end >= start`), at least one working day, not half-day (D-016).
2. Count working days excluding weekends and holidays.
3. Compute available balance = entitlement − used − **pending** (working days) for the same type and leave year. PENDING requests reserve available balance (D-018).
4. Reject overlap with any `PENDING` or `APPROVED` request for the same employee and period; `REJECTED`/`CANCELLED` requests do not block (D-018).
5. Reject insufficient available balance.
6. Persist as `PENDING` and increase `pending_days` in the same transaction (see §5.3.1).

**Approval (row-locked transaction).**
1. Authorize: approver is the employee's direct manager, or HR Admin fallback when there is no manager; never the requester (no self-approval, including HR Admin).
2. Ensure the request is still `PENDING` (idempotent decision).
3. In one database transaction: lock the request then the balance row (`SELECT ... FOR UPDATE`, fixed lock order), revalidate the available balance, move the working days from pending to used (`pending_days -= n`, `used_days += n`), set `APPROVED` with approver and decision time, write the ledger entry, and write the audit record.
4. Two concurrent approvals cannot both succeed; the balance must not go negative unless a decision explicitly allows it (OQ-LEV-05 is open).
5. On any failure, the whole transaction rolls back; status and balance remain unchanged.

**Rejection:** authorized approver sets `REJECTED`; `pending_days` is released exactly once (`pending_days -= n`, `used_days` unchanged), a ledger entry is written, and audit is recorded. The release is idempotent: a ledger idempotency key keyed to the request prevents a double release if the decision is retried.

**Cancellation.**
- `PENDING` by the owning employee: `CANCELLED`; the pending reservation is released exactly once (`pending_days -= n`, `used_days` unchanged) with a ledger entry and audit. Pending never deducted `used_days`.
- `APPROVED` by HR Admin or authorized Company Admin only (D-024), with audit. Only the unused portion is returned: `used_days` is reduced by the unused days exactly once, with a ledger entry recording actor, timestamp, reason, and adjustment details. Consumed leave is not automatically refunded; if the leave has started, HR performs a documented adjustment. The effective date is the cancellation date.
- No other cancellation paths.

**Ledger and audit.** The balance ledger is `leave_balance_transactions` ([[DATABASE-DESIGN#4.14 leave_balance_transactions (ledger, append-only)]]): append-only, with `(tenant_id, idempotency_key)` uniqueness so each movement applies at most once. Every balance movement is recorded there and in an audit entry; the `leave_balances` row is a materialized total that must reconcile from the ledger. The ledger is the source of truth for balance history, not the audit log.

**Holidays and leave types.** Working-day calculation uses tenant holidays. Definition of holidays (national/company) is **TODO** (OQ-LEV-08). Leave type behavior (paid/unpaid, deducts balance) is data-driven.

#### 5.3.1 Balance mutation invariants

- Available = `entitlement_days − used_days − pending_days`.
- PENDING/APPROVED reserve; REJECTED/CANCELLED do not.
- Approval moves pending → used. Rejection and pending cancellation release pending exactly once, leaving used unchanged.
- Approved cancellation returns only unused days exactly once, with ledger and audit.
- Every mutation is transactional (lock request, then balance) and ledger-idempotent.

### 5.4 Audit data flow

Audit writes for security-relevant and business-critical actions (login security events, user/role changes, password reset, leave decision/cancellation, configuration changes) occur in the same transaction as the change where atomicity matters. Audit records are tenant-scoped and readable only with `audit_log:read`.

### 5.5 Configuration services: identity vs policy

`ORG` exposes work-location data through **two application services with separate authorization boundaries**, matching the distinct permissions `work_location:manage` and `attendance_config:manage` in [[PERMISSION-MATRIX#3. Permission catalog]]. `SYS` owns tenant-level settings.

| Endpoint | Service | Fields it may change | Route permission | Service-level check |
|---|---|---|---|---|
| `PATCH /work-locations/{id}` | `WorkLocationService.updateIdentity` | `name`, `latitude`, `longitude`, `timezone`, `is_active` | `work_location:manage` | Tenant-scoped id lookup; only the identity columns are written. |
| `PATCH /work-locations/{id}/attendance-policy` | `AttendancePolicyService.updatePolicy` | `gps_radius_m`, `gps_accuracy_threshold_m`, `late_grace_minutes`, `work_start_time`, `work_end_time`, `working_days` | `attendance_config:manage` | Same tenant-scoped id lookup; validates policy ranges; never writes identity columns. |
| `GET /company-settings` | `CompanySettingsService.get` | none (read) | `company_settings:manage` | Tenant from context; returns tenant defaults only. |
| `PATCH /company-settings` | `CompanySettingsService.update` | Tenant defaults: default schedule, default radius/accuracy/grace, location-retention configuration | `company_settings:manage` | Company Admin scope per [[PERMISSION-MATRIX#4. Matrix]]; validated and audited. |

Rules:

- Both services resolve the tenant from the principal context (§4.3, §8.1) and never accept a tenant argument from the controller or DTO.
- A work-location id belonging to another tenant resolves to `404 NOT_FOUND`, not `403` (§6.3, [[PERMISSION-MATRIX]] NT-04).
- DTO whitelisting rejects policy fields on the identity endpoint and identity fields on the policy endpoint (`422 VALIDATION_FAILED`), so a permission for one group cannot be used to change the other.
- Policy validation: `gps_radius_m > 0`, `gps_accuracy_threshold_m > 0`, `late_grace_minutes >= 0`; the accuracy gate never extends the radius (D-006, §5.2).
- Configuration changes are audited (§8.7) and take effect on the next attendance evaluation. Caching/invalidation strategy is **TODO**; until it is defined, attendance reads configuration from the database per request.
- Changing configuration is not retroactive: stored `attendance_events` and derived `attendance_days` are unchanged.

[[ADR-004-sys-security-parameters]] and [[API-CONTRACT#4. Endpoint index]] record this split: `PATCH /work-locations/{id}` is guarded by `work_location:manage`, `PATCH /work-locations/{id}/attendance-policy` by `attendance_config:manage`, and reads accept `work_location:manage`, `attendance_config:manage`, or `employee:manage`. `is_active` is an identity field under `work_location:manage` ([[PERMISSION-MATRIX#3. Permission catalog]]), and its request schema is published in [[API-CONTRACT#4. Endpoint index]]. `POST /work-locations` is owned by `work_location:manage`, with policy fields initialized from tenant defaults.

### 5.6 Employee domain (EMP)

EMP owns the employee master record and its dependent personal data (`employees`, `emergency_contacts`). It is the identity anchor that `ATT`, `LEV`, `RPT`, and `ESS` reference; those modules read it through EMP's public service and never write its tables (§3.3).

> **Contract note.** [[SRS-EMPLOYEE]] now defines the functional EMP behavior (create/list/detail/update/status, self/team read) and the canonical EMP error codes. This section records the backend implementation contract against it, [[DATABASE-DESIGN#4.8 employees]], [[API-CONTRACT#7. Error semantics]], and `openapi.yaml`. Open business questions (`OQ-EMP-04` status lifecycle, `OQ-EMP-05` account creation authority) are marked TODO and are not decided here.

#### 5.6.1 Module dependencies and public surface

- NestJS dependency: `EmpModule` imports `SysModule` (tenant/principal context, audit) and `OrgModule` (department, position, work-location reference validation). `EMP → SYS, ORG`; EMP must not be imported by SYS or ORG (acyclic, §2.3). SYS owns authentication, users/roles, and account provisioning (`user:provision`, D-029); EMP owns employee master data only.
- Owned tables: `employees`, `emergency_contacts`.
- Public contract exported to `ATT`, `LEV`, `RPT`, `ESS`: `EmployeePublicService` with read methods (`getById`, `getByUserId`, `getDirectReportDetail`) and a narrow employee summary type. Prisma models, repositories, and DTOs are not exported.
- Controllers stay thin: route + permission metadata + DTO in, application-service call out. Lifecycle and scope rules live in `EmployeeService`.

#### 5.6.2 Data contract

`employees` is tenant-owned (registered in the Prisma tenant registry, §8.1). Every row carries `tenant_id` and is reached only through composite keys that include it.

| Group | Fields |
|---|---|
| Required | `tenant_id` (server context only), `id`, `employee_no`, `full_name`, `join_date`, `status` |
| Optional | `email`, `phone`, `birth_date`, `address`, `department_id`, `position_id`, `work_location_id`, `manager_id` |
| System-managed | `created_at`, `updated_at`, `deactivated_at` |

Rules:

- `tenant_id` is never accepted from a DTO; it is injected from the principal context (§4.3, §8.4). A client-supplied `tenant_id` is rejected with `400 TENANT_CONTEXT_FORBIDDEN`.
- `employee_no` is unique per tenant (`UNIQUE (tenant_id, employee_no)`). It is immutable after creation unless a documented HR correction workflow exists.
- `department_id`, `position_id`, `work_location_id`, and `manager_id` are composite-FK references scoped to the same tenant. An invalid, inactive, or cross-tenant reference supplied in the body resolves as `422 EMP_INVALID_REFERENCE`; a missing or cross-tenant **path** resource (`/employees/{id}`) resolves as `404` (never `403`, §6.3, NT-04).
- `manager_id` may not equal the employee's own `id` (`CHECK (manager_id <> id)`); the service rejects self-management with `422 EMP_MANAGER_SELF` and a manager cycle with `422 EMP_MANAGER_CYCLE` ([[API-CONTRACT#7. Error semantics]]).
- The account link is owned by SYS: `users.employee_id` is the single authoritative link (one account per employee via the partial unique `(tenant_id, employee_id) WHERE employee_id IS NOT NULL`). `employees` stores no second `user_id` FK; EMP reads the link through SYS and never writes `users`.
- `deactivated_at` is set when the employee leaves the active lifecycle; it is null while the employee is active. Production rows are never hard-deleted.

#### 5.6.3 Status lifecycle

Canonical status enum: `ACTIVE`, `PROBATION`, `CONTRACT`, `RESIGNED`, `INACTIVE`.

- Creation defaults to `ACTIVE` and accepts only `ACTIVE`, `PROBATION`, or `CONTRACT`; `RESIGNED` and `INACTIVE` cannot be set on create.
- `ACTIVE`, `PROBATION`, `CONTRACT` are working states and `RESIGNED`/`INACTIVE` are non-active states. [[DATABASE-DESIGN#4.8.1]] requires `deactivated_at` to be set in the same transaction when status becomes `RESIGNED`/`INACTIVE`, and cleared only on an explicitly authorized reactivation.
- **DEFERRED (D-030; OQ-EMP-04):** the mapping of status to login-account state, session revocation on terminal status, the full transition matrix, and rehire/reactivation semantics are **not decided**. Slice 1 implements basic creation and profile management only; the backend must not encode transition or rehire rules until [[SRS-EMPLOYEE]] and the founder decide them.
- When the transition matrix is approved, an invalid transition returns `409 EMP_INVALID_STATUS_TRANSITION` ([[API-CONTRACT#7. Error semantics]]); the code exists, but the matrix is open (OQ-EMP-04).
- There is **no hard delete** and no `DELETE /employees/{id}` endpoint (BRULE-EMP-002); deactivation is `PATCH /employees/{id}` with a status change ([[DATABASE-DESIGN#7. Referential actions and retention]]).

#### 5.6.4 Application service methods

`EmployeeService` (business rules + object authorization) delegates persistence to `EmployeeRepository`.

| Method | Behavior |
|---|---|
| `create(dto)` | Validate DTO; resolve tenant from context; normalize/trim `employee_no` and `full_name`; default `status` to `ACTIVE` and allow only `ACTIVE`/`PROBATION`/`CONTRACT`; check `employee_no` duplicate → `409 EMP_DUPLICATE_EMPLOYEE_NO`; resolve optional ORG/manager references tenant-scoped (invalid, inactive, or cross-tenant → `422 EMP_INVALID_REFERENCE`); account creation is a separate SYS operation under `user:provision` (D-029, §4.2/§5.6.7), not a nested field; write audit `employee.created`; return the employee. |
| `list(query)` | Use tenant-wide scope for `employee:manage` and own-record scope for `employee:read:own`. Tenant-scoped cursor pagination, `search`, `status` and `department_id` further constrain the allowed rows (§5.6.9); maximum `limit` 100. A Manager without a linked employee receives an empty page (D-058). |
| `getById(id)` | Allow `employee:manage`, `employee:read:team` (detail-only, only when `target.manager_id == principal.employeeId`, D-031), or `employee:read:own` (only when `id == principal.employeeId`); tenant-scoped lookup; missing or cross-tenant **path** resource → `404`. |
| `update(id, dto)` | Require `employee:manage` (self-service updates are not in MVP); partial update; validate same-tenant ORG/manager references (`422 EMP_INVALID_REFERENCE`); `manager_id == id` → `422 EMP_MANAGER_SELF`; manager cycle → `422 EMP_MANAGER_CYCLE`; `employee_no` not updatable here; write audit `employee.updated`. |
| `changeStatus(id, status)` | **DEFERRED (D-030)**: not implemented in Slice 1 beyond the documented data rule. `deactivated_at` is set for `RESIGNED`/`INACTIVE` ([[DATABASE-DESIGN#4.8.1]]); the transition matrix, account/session side effects, and rehire are TODO pending OQ-EMP-04 (§5.6.3). When implemented, an invalid transition is `409 EMP_INVALID_STATUS_TRANSITION` and the audit is `employee.status.changed` with before/after status only. |

Every method takes the principal from context; none accepts `tenant_id` as an argument. Any multi-write operation that is implemented runs inside one interactive transaction using the extended Prisma client (§8.9). Account provisioning is a separate SYS transaction under `user:provision` (D-029, §4.2), and status-driven side effects are deferred (D-030, §5.6.3).

#### 5.6.5 DTO validation

- Global `ValidationPipe` with `whitelist: true`, `forbidNonWhitelisted: true`, and primitive transformation.
- `CreateEmployeeDto`: `employee_no` (string, required, trimmed, bounded length), `full_name` (string, required, non-empty), `join_date` (ISO date, required), `status` (optional enum; defaults to `ACTIVE`; only `ACTIVE`/`PROBATION`/`CONTRACT` accepted), `email` (email, optional), `phone` (optional), `birth_date` (ISO date, optional), `address` (optional, bounded), `department_id`/`position_id`/`work_location_id`/`manager_id` (UUID, optional). Account fields are **not** accepted here; account provisioning is the separate `user:provision` operation (D-029, §4.2).
- `UpdateEmployeeDto`: all fields optional except that at least one field must be present; `status` is a valid enum member; `employee_no` is not accepted; unknown fields are rejected.
- `ListEmployeesQueryDto`: `cursor` (opaque string), `limit` (integer 1–100, default 20), `status` (enum), `department_id` (UUID).
- Error semantics follow [[API-CONTRACT#7. Error semantics]]: `400 BAD_REQUEST` for malformed input (unparseable body/query, unknown or forbidden fields, malformed cursor) and `400 TENANT_CONTEXT_FORBIDDEN` for client tenant context; `422 VALIDATION_FAILED` for semantic validation (out-of-range values, invalid create status) and the EMP registry codes `EMP_MANAGER_SELF`, `EMP_MANAGER_CYCLE`, `EMP_INVALID_REFERENCE`; `409` for duplicates (`EMP_DUPLICATE_EMPLOYEE_NO`, `EMP_DUPLICATE_EMAIL`, `EMP_USER_ALREADY_LINKED`) and state conflicts (`EMP_INVALID_STATUS_TRANSITION`); `404` only for path resources that are missing or cross-tenant. No new codes are invented locally.

#### 5.6.6 Tenant-scoped repository

- `EmployeeRepository` uses the extended `PrismaClient`; it never accepts a tenant argument from callers.
- Reads use composite unique inputs including `tenant_id` (for example `findUnique({ where: { tenant_id_id: ... } })`); no post-fetch tenant check is accepted as isolation (§8.1).
- Writes inject `tenant_id` on create and verify it on update.
- Listing filters and counts are tenant-filtered by the extension; raw SQL is not used for employee reads/writes.
- A schema/registry test asserts `employees` and `emergency_contacts` are registered as tenant-owned.

#### 5.6.7 User-account link handling (D-029)

- One login account per employee at most, enforced by the partial unique `(tenant_id, employee_id) WHERE employee_id IS NOT NULL` on `users` ([[DATABASE-DESIGN#6.1 Unique constraints]]). `users.employee_id` is the authoritative link; `employees` has no `user_id` column.
- Account provisioning is **decided by D-029** and owned by SYS (§4.2): **HR Admin only** calls `POST /employees/{id}/account` (`user:provision`) for an **existing** employee. It is not part of `POST /employees`, and Company Admin does not use it.
- The endpoint always creates an `EMPLOYEE` account; any other role is `403`. HR Admin never receives `user:manage`. Company Admin retains full user/role management through `user:manage` on separate user-administration surfaces (not this endpoint, not necessarily in Slice 1).
- Tenant comes from the principal context; a target employee outside the tenant is `404` on the path resource. The operation is audited as `user.provisioned`.
- `users.employee_id` is set by SYS (EMP never writes `users` directly, §3.3); the temporary password is supplied by the administrator, validated, hashed by SYS, and never returned or logged (D-017); a partially created state must not survive a failed transaction.
- Account/session side effects of status changes remain deferred (D-030, §5.6.3).

#### 5.6.8 Manager scope checks (service layer)

- Route permissions are coarse (`employee:manage`, `employee:read:team`, `employee:read:own`); object scope is enforced in `EmployeeService`.
- `employee:read:team` is **detail-only** (D-031): a manager may call `getById` only for employees with `manager_id == principal.employeeId`; a manager cannot read peers, superiors, or other managers' reports (D-015, [[PERMISSION-MATRIX#5. Object-level rules]]).
- Manager `list` uses only the linked own record through `employee:read:own` (D-058). Apply tenant and own-record scope even when filtering or paginating.
- In the MVP matrix, `employee:manage` is granted only to Company Admin and HR Admin. The team read scope must still be enforced when called internally.
- `employee:read:own` (`getById` for the principal's own employee) is restricted to `id == principal.employeeId`.
- No self-approval and no scope widening through query parameters; a `manager_id` filter never overrides the principal scope.

#### 5.6.9 Pagination and filtering

- Cursor pagination as defined by `CursorParam`/`LimitParam`/`Pagination` in `openapi.yaml`: opaque cursor, `limit` minimum 1, maximum 100, default 20.
- Ordering is stable and total: `created_at DESC, id DESC` (tie-breaker on `id`). The cursor encodes the last row's ordering key; a malformed cursor is `400 BAD_REQUEST`, while an out-of-range `limit` is `422 VALIDATION_FAILED`.
- Filters: `status` (enum), `department_id` (UUID). Filters combine with AND and are always tenant-scoped; there is no cross-tenant filter or tenant override.
- Response shape: `{ data: Employee[], pagination: { next_cursor: string | null, has_more: boolean } }`. `has_more` is computed by fetching `limit + 1` rows and trimming.
- Cursor pagination is chosen over offset to avoid duplicates/skips when rows are inserted during paging.

#### 5.6.10 Audit events

Audit writes use the contract in §8.10 and are written in the same transaction as the change.

| Action | When | Recorded (redacted) |
|---|---|---|
| `employee.created` | Employee record created (no account is created by this operation) | actor from principal, tenant from context, `entity_type=employee`, `entity_id`, `after` limited to non-sensitive whitelist fields (`employee_no`, `status`, `department_id`, `position_id`, `work_location_id`, `manager_id`) |
| `employee.updated` | Mutable employee fields changed | `before`/`after` for the same whitelist; changed field names; no email/phone/address/birth_date values |
| `employee.status.changed` | Status transition | `before`/`after` status and `deactivated_at` presence only |
| `user.provisioned` | A separate SYS operation provisions an Employee account via `POST /employees/{id}/account` | actor from principal, tenant from context, `entity_type=user`, target `employee_id`/`user_id`, assigned role `EMPLOYEE`, outcome; never the temporary password or token |

Never recorded: password or temporary password, tokens/hashes, full personal-data payloads, address, birth date, phone, or email. `actor_user_id`/`actor_type` come from the verified principal; system-triggered deactivation uses `actor_type=SYSTEM` with a descriptive action. Tenant comes from context, never from the request.

#### 5.6.11 Backend acceptance criteria (EMP)

Testable at the API/integration layer with real PostgreSQL and two tenants (A, B) unless stated otherwise.

| ID | Given | When | Then |
|---|---|---|---|
| AC-EMP-BE-001 | HR Admin of tenant A | Creates an employee with valid required fields | `201`, row stored with `tenant_id = A`, `employee_no`, `full_name`, `join_date`, status `ACTIVE`; `employee.created` audited with principal actor. |
| AC-EMP-BE-002 | An employee with `employee_no = X` exists in tenant A | Another employee with `employee_no = X` is created in A | `409 EMP_DUPLICATE_EMPLOYEE_NO`; no second row. |
| AC-EMP-BE-003 | The same `employee_no = X` exists only in tenant B | HR Admin of A creates `X` | Succeeds in A; per-tenant uniqueness is respected. |
| AC-EMP-BE-004 | Tenant A principal | Reads/updates an employee id belonging to B via `/employees/{id}` | `404 NOT_FOUND`; no B data returned or changed. |
| AC-EMP-BE-005 | Tenant A principal | Sends `tenant_id = B` in body/query/header | `400 TENANT_CONTEXT_FORBIDDEN`; nothing written to B. |
| AC-EMP-BE-006 | HR Admin | Creates an employee with `department_id` from another tenant or inactive | `422 EMP_INVALID_REFERENCE`; no row created. |
| AC-EMP-BE-007 | HR Admin | Provisions an Employee account for an existing employee via `user:provision` | Account created with `users.employee_id` set and only the `EMPLOYEE` role; `user.provisioned` audited; no plaintext password returned. |
| AC-EMP-BE-008 | HR Admin | Requests a non-Employee role (Manager/HR Admin/Company Admin) through `user:provision` | `403`; no account or role change. Company Admin keeps full `user:manage`. |
| AC-EMP-BE-009 | Employee principal | Reads their own employee record | `200` via `employee:read:own`; reads another employee's record → `404`/`403` per contract, never data. |
| AC-EMP-BE-010 | Manager principal | Requests direct-report detail and non-report detail, then lists employees | Direct report allowed via `employee:read:team` (detail-only); non-report denied; list contains at most the Manager's own employee record (D-058). |
| AC-EMP-BE-011 | HR Admin | Requests `limit = 101` | `422 VALIDATION_FAILED`; maximum is 100. |
| AC-EMP-BE-012 | 25 employees in tenant A | Lists with `limit = 20` twice using the returned cursor | First page 20 rows with `has_more = true`; second page 5 rows with `has_more = false`; no duplicates or gaps. |
| AC-EMP-BE-013 | Active employee | A status change is requested | **DEFERRED (D-030)**: the transition matrix/rehire are not implemented in Slice 1; `deactivated_at` follows [[DATABASE-DESIGN#4.8.1]] once implemented. |
| AC-EMP-BE-014 | HR Admin | Attempts `DELETE /employees/{id}` | Route does not exist (`404`/`405`); no hard delete path. |
| AC-EMP-BE-015 | Employee update | It succeeds | `employee.updated` audit has no email, phone, address, birth date, password, or token. |
| AC-EMP-BE-016 | Manager `manager_id` set to self | Update is submitted | `422 EMP_MANAGER_SELF`; no self-management. |
| AC-EMP-BE-017 | HR Admin | Creates an employee with `status = RESIGNED` or `INACTIVE` | `422 VALIDATION_FAILED`; no row. Creation accepts only `ACTIVE`, `PROBATION`, `CONTRACT` and defaults to `ACTIVE`. |
| AC-EMP-BE-018 | Employee in a terminal status | A transition disallowed by the approved matrix is submitted | **DEFERRED (D-030)**: asserted only after the matrix is approved; expected `409 EMP_INVALID_STATUS_TRANSITION`. |
| AC-EMP-BE-019 | Manager assignment | It would create a cycle (A→B→A) | `422 EMP_MANAGER_CYCLE`; no change. |
| AC-EMP-BE-020 | List request | The cursor is malformed | `400 BAD_REQUEST`; no page returned. |

## 6. API interactions

### 6.1 Contract ownership

- OpenAPI is the machine-readable contract ([[API-CONTRACT]]). It is generated from NestJS controllers/DTO decorators and committed to the repository.
- Endpoint paths, DTO fields, error codes, and pagination parameters are **TODO** until the contract is approved. This document does not invent them.

### 6.2 OpenAPI drift gate

CI regenerates the specification and compares it with the committed file. Any difference fails the build, forcing an explicit contract change. Consumers (web and Flutter) are updated in the same change. Flutter client types may be generated from OpenAPI.

### 6.3 Error envelope

The error contract is owned by [[API-CONTRACT#7. Error semantics]]; this document does not invent codes. Errors use RFC 9457 Problem Details (`application/problem+json`) with an application `code` extension, plus `trace_id` and field-level `errors[]` (`{ field, code, message }`). The canonical code registry lives in [[API-CONTRACT]] (for example `ATT_OUT_OF_RADIUS`, `ATT_LOW_ACCURACY`, `LEV_INSUFFICIENT_BALANCE`, `LEV_OVERLAP`, `LEV_NOT_APPROVER`, `LEV_SELF_APPROVAL`, `LEV_INVALID_STATE`, `TENANT_CONTEXT_FORBIDDEN`). Requirements:
- Never expose stack traces, SQL, tokens, or personal data.
- Validation errors are field-addressable.
- Domain rejections use the registry codes; adding a code is a contract change made in [[API-CONTRACT]], not locally.
- Client-supplied tenant context returns `400 TENANT_CONTEXT_FORBIDDEN`; cross-tenant identifiers return `404 NOT_FOUND` (not `403`) to avoid existence disclosure ([[PERMISSION-MATRIX]] NT-04).

### 6.4 Idempotency and concurrency in the API

- Attendance clock endpoints accept an idempotency key.
- Leave decisions are idempotent per request and guarded by row locks.
- Pagination, filtering, sorting, and time formats follow [[API-CONTRACT]] conventions (**TODO**).

## 7. Failure handling

| Area | Failure | Backend behavior |
|---|---|---|
| Auth | Missing/invalid/expired access token | Reject unauthenticated; no data access. |
| Auth | Revoked session or inactive user | Reject; force re-login. |
| Auth | Refresh token reuse | Revoke session family; audit security event. |
| Tenant | Missing context | Fail closed: reject, never run an unscoped query. |
| Tenant | Cross-tenant relation | Database composite FK rejects; map to not-found/forbidden per contract. |
| Attendance | Out of radius | Reject; no event created. |
| Attendance | Accuracy above threshold | Reject; radius not extended; no event. |
| Attendance | Permission denied | Reject clock-in; no event. |
| Attendance | Duplicate idempotency key | Return prior result; no new event. |
| Attendance | Employee inactive / missing location or schedule | Reject with configuration error; no event. |
| Attendance | Offline device | Client cannot submit; server does not accept queued offline events in MVP. |
| Leave | Insufficient balance at submit | Reject; no request. |
| Leave | Overlap | Reject; no request. |
| Leave | Balance changed before approval | Row lock + revalidation rejects atomically; request stays PENDING. |
| Leave | Unauthorized/self approver | Reject; audit where security-relevant. |
| Leave | Decision on non-PENDING | Reject as invalid state; no balance change. |
| Database | Transaction failure | Roll back entirely; no partial status/balance change. |

Failures must be safe: a rejected request leaves no partial event, request, or balance mutation.

## 8. Security and tenant isolation

### 8.1 Tenant guard as a Prisma client extension

- Maintain an **explicit registry** of tenant-owned Prisma models in the shared kernel. A model is tenant-owned if its table stores company data (see [[DATABASE-DESIGN]]).
- The extension:
  - injects `tenantId` into `where` for reads (`findMany`, `findFirst`, counts, aggregates), and into `data` for creates;
  - verifies `tenantId` on updates/deletes and refuses operations without tenant context;
  - fails closed when context is absent.
- `findUnique` cannot be filtered by an arbitrary field: tenant-aware lookups use **composite unique inputs** that include `tenantId` (for example a tenant-scoped unique key). Do not rely on post-fetch checks for isolation.
- Interactive transactions use the extended client so the extension applies inside `$transaction`.
- Nested writes/relations are covered by the registry and composite FKs; the extension must not silently skip a model that was forgotten in the registry. A test asserts the registry matches all tenant-owned models in the schema.

### 8.2 Composite foreign keys

All tenant-owned relations include `tenant_id` in the foreign key (composite FK), so the database itself rejects a row referencing another tenant's parent. This is the last line of defense behind the extension.

### 8.3 Raw SQL policy

- Prefer Prisma query APIs. Raw SQL (`$queryRaw`, `$executeRaw`) bypasses the extension and requires explicit justification and review.
- Every raw query must include an explicit `tenant_id = $tenant` predicate bound from the server context, never from client input.
- Raw SQL that cannot be tenant-filtered is forbidden.
- A lint/search check flags raw SQL occurrences for review.

### 8.4 No client-supplied tenant

- DTO validation rejects or strips `tenant_id` in body, query, or headers.
- No endpoint accepts tenant selection from a client. Tenant is derived from the principal.
- Negative test NT-09 verifies a client-supplied tenant is ignored or rejected.

### 8.5 Mandatory negative tests

At minimum ([[PERMISSION-MATRIX#8. Verification]]): cross-tenant read/write returns not-found; employee reads another employee's attendance; manager decides outside direct reports; manager/HR decides own request; employee cancels an approved request; manager changes configuration; unauthenticated request; client-supplied tenant; manager mutates balances directly. Each positive permission has at least one positive and one negative test.

### 8.6 Authorization model

- **Permission catalog** from [[PERMISSION-MATRIX]] (final names **TODO** in [[API-CONTRACT]]). Roles are permission bundles.
- **Route guard** enforces coarse permission (is the caller allowed to attempt this operation at all?).
- **Service-level checks** enforce object scope: employee self (`target.employee_id == principal.employee_id`), manager direct reports (`target.manager_id == principal.employee_id`), HR tenant-wide, Company Admin administrative; status checks; and separation of duties (no self-approval, including HR fallback).
- Authorization is never skipped for convenience and never delegated to the UI.

### 8.7 Audit logging

**Recorded:** actor user id (nullable), actor type, tenant id, action, resource type/id, outcome, timestamp, request id, and redacted change summary. Security events include login failures, refresh reuse, password reset, role/permission changes, account provisioning (`user.provisioned`), deactivation, and leave decisions/cancellations.

**Never logged:** passwords or temporary passwords, access/refresh tokens or their hashes, precise GPS coordinates, full personal data payloads, and leave reasons or other sensitive free text beyond what an audit requirement needs. Attendance coordinates are business data stored in `attendance_events` under access control, not application logs.

**Location retention and purge (D-023).** Precise location data (coordinates, accuracy, computed distance) is retained for a configurable window (demo: 90 days) and then purged by a backend purge job, while non-location attendance facts (employee, date, in/out times, lateness) are kept as business records. The backend owns: honoring the configured retention value, running the purge, and keeping precise location separable from attendance facts so it can be purged without destroying the business record. Production retention requires legal/regulatory verification; 90 days is not claimed as universally compliant. The exact purge job schedule remains **TODO** ([[SECURITY-DESIGN]], OQ-ATT-01). Audit-log retention is specified in §8.10.

### 8.8 Authentication parameter baseline (SYS)

This is the backend's configured baseline for authentication. It enforces D-008, D-017, D-019 and D-022 without changing them, and mirrors the technical defaults recorded in [[ADR-004-sys-security-parameters]] (AUTH-P-01…12). D-032 approves these ADR-004 defaults as the MVP implementation baseline; they remain configurable. Argon2id parameters must be benchmarked before production release, and a production security review is mandatory. Secrets and keys come from configuration/secret storage, never from source code.

| Parameter | Baseline | Backend enforcement |
|---|---|---|
| Access token lifetime | 15 minutes | Signed JWT with `exp`; the guard rejects an expired token with `401 AUTH_TOKEN_EXPIRED`. |
| Refresh token lifetime | 7 days, sliding | Each successful refresh extends the successor token's expiry, but never beyond `absolute_expires_at`; the raw token is stored only as a hash. |
| Absolute session lifetime | 30 days | `absolute_expires_at` is an immutable family anchor set at initial authentication and copied unchanged to every successor row. Refresh is refused after it regardless of the sliding expiry, after which the family is revoked and re-login is required. |
| Rotation, hashing, reuse detection | Rotate on every refresh; SHA-256 hash at rest; constant-time compare; detect reuse | `sid` = family id (`sessions.family_id`), stable across rotation. Each refresh inserts a successor in the same family, copies `absolute_expires_at`, and sets the predecessor's `replaced_by_session_id` and `rotated_at`, chaining rows. Presenting a rotated token outside the grace window revokes the whole family and session and raises `token.reuse_detected`. |
| Concurrent-refresh grace | 30 seconds, client single-flight | A rotated token re-presented within 30 s of its rotation returns the already-issued successor result instead of triggering reuse revocation; after 30 s it is treated as reuse. The grace is bounded by the predecessor's stored `rotated_at` and is never extended by retries. |
| Session-row cleanup | Expiry/revocation based | Cleanup must never delete the family anchor row before `absolute_expires_at`. Expired or revoked rows may be purged afterward, subject to audit/security-investigation needs; the exact retention period for revoked/expired rows remains open. |
| Access-token signing | HS256, 256-bit secret, `kid` header, active + previous key, 90-day rotation | The active key signs; the previous key only verifies during rotation overlap. Unknown `kid`, `alg: none`, or a non-HS256 algorithm is rejected. Secrets come from environment/secret manager. |
| Password hashing | Argon2id, `m=19456` KiB, `t=2`, `p=1`, salt 16 B, hash 32 B | Used for passwords and temporary passwords; verification uses the stored parameters and is tuned upward after benchmarking, never below the baseline. Benchmark before production release (D-032). A dummy verification runs when the account is not found to equalize timing. |
| Refresh cookie (web) | `HttpOnly; Secure; SameSite=Lax; Path=/auth;` no `Domain`; login `Max-Age` = refresh TTL; refresh `Expires` = committed successor expiry | `Secure` may be relaxed only for localhost development. Set and cleared only by the server; the refresh token never appears in a JSON response body on web. Access token is `Authorization: Bearer`, not a cookie. |
| CSRF defense | Origin/Referer validation **and** double-submit token | Applied to cookie-authenticated refresh/logout requests; a missing or mismatched origin or double-submit value is rejected. Bearer-authenticated API calls are not cookie-authenticated and need no CSRF token. |
| Login rate limit | 5 failed attempts / 15 min per account | Exceeding it returns `429 AUTH_RATE_LIMITED`. A 15-minute temporary lockout applies after 10 failed attempts in the window; there is no permanent lock. |
| Login rate limit | 20 attempts / 15 min per IP | Same `429` response; evaluated independently of the account limit. |
| Inactive account | `403 AUTH_ACCOUNT_DISABLED` only after valid credentials | Credentials are verified first. An invalid password with an inactive account returns the same generic `401 AUTH_INVALID_CREDENTIALS` as any other failure; only a valid credential reveals the disabled state. |

Additional invariants:

- Lockout and rate-limit responses must not disclose whether the account exists; the counter is keyed by normalized email/account and by source IP.
- Password-policy violations return `400 AUTH_PASSWORD_POLICY`; `422 VALIDATION_FAILED` covers only non-policy request validation (missing/unknown field, wrong type, confirmation mismatch). See §4.2.
- Admin password reset and deactivation revoke the affected session(s); reuse detection revokes the family. A successful self-service password change (D-034) revokes all other active session families but preserves the current authenticated family, which stays usable; other families' refresh fails with `401 AUTH_SESSION_REVOKED`. The per-request session check makes revocation effective on the next request.
- A session whose token `tid`/`sub` does not match the stored session/user is revoked and rejected.
- The Prisma schema/migration change adding `absolute_expires_at` and `rotated_at` belongs to the TASK-SYS-001 implementation; this document records the backend contract only.

### 8.9 Tenant context lifecycle, transactions, and raw SQL

This consolidates the enforcement of D-009 (§8.1–§8.5; [[TENANT-ISOLATION-ARCHITECTURE]]).

**Context lifecycle.**

1. The authentication guard validates the access token, loads the session and user, checks the session is not revoked and the user/tenant active, and only then creates the immutable context `{ tenantId, userId, employeeId, sessionId, permissionsVersion }`.
2. The context is stored in `AsyncLocalStorage` for the request scope with `als.run(...)`; it is never mutated afterwards and is discarded when the request completes.
3. Controllers and DTOs cannot set or override it. A `tenant_id` in body, query, or header is rejected with `400 TENANT_CONTEXT_FORBIDDEN` (§8.4).
4. Background jobs, seeds, and reset scripts create an explicit context from trusted input; there is no ambient "system" context that can query every tenant and no single-tenant bypass flag.

**Prisma extension boundaries.**

- The extension wraps the only application `PrismaClient`; a second, unextended client is a lint/architecture-test failure.
- The registry of tenant-owned models is explicit and a schema test asserts it matches every tenant-owned model. Exemptions are limited to the auth lookup path (tenant discovery and session reads before context exists) and global reference data, and are tested.
- Reads are filtered, creates inject `tenantId`, and updates/deletes verify it. `findUnique` uses composite unique inputs that include `tenantId`; a post-fetch check is not accepted as isolation.
- Nested writes/`connect`/`upsert` are not fully rewritable by the extension: composite foreign keys plus service-level ownership checks cover them (§8.2).

**Raw SQL restrictions.**

- Prefer the Prisma query API. `$queryRaw`/`$executeRaw` require written justification and review, and every statement includes an explicit `tenant_id = $tenant` predicate bound from server context, never from client input.
- Raw SQL that cannot be tenant-filtered is forbidden. A lint/search check flags raw SQL for review. Row locks (`SELECT ... FOR UPDATE`) are raw SQL and follow the same rule.

**Transaction handling.**

- Interactive transactions use the extended client so the extension applies inside `$transaction`.
- The ambient tenant context flows into the transaction; it is never re-read from client input.
- Lock ordering is fixed (leave request, then balance row) and transactions do not span external calls. The default isolation level is used unless a documented reason requires otherwise.
- On failure the whole transaction rolls back; no partial event, request, status, or balance change survives.

**Two-tenant negative tests.** The mandatory set is NT-TEN-01…14 in [[TENANT-ISOLATION-ARCHITECTURE#8.5 Negative test strategy (two tenants)]] plus NT-01…13 in [[PERMISSION-MATRIX#8. Verification]], run against two tenants (A and B) on real PostgreSQL.

### 8.10 Audit event contract, append-only enforcement, and retention

**Event fields** (aligned with `audit_logs` in [[DATABASE-DESIGN#4.4 audit_logs]] and [[ADR-004-sys-security-parameters]] AUD-P-01): `tenant_id`, `actor_user_id` (nullable), `actor_type` (`USER` | `SYSTEM`), `action` (stable verb such as `auth.login.failed`, `user.provisioned`, `leave.request.approved`, `system.attendance.purge`), `entity_type`, `entity_id`, `before`/`after` (redacted), `metadata` (outcome, reason code, correlation), `request_id`, `ip_hash`, `user_agent`, `created_at`.

**IP privacy (D-033).** Raw IP addresses are never persisted in audit events or sessions. `ip_hash` is a keyed HMAC-SHA-256 of the client IP; the key is a deployment secret and is never stored with the row. The same strategy applies to `audit_logs.ip_hash` and to session rows, replacing the former raw-IP column (KI-008 reconciliation; the DATABASE-DESIGN rename is tracked outside this document). The hash supports rate-limit and investigation correlation without retaining the raw address. No other raw network identifier is stored for this purpose.

**Principal attribution (final).** The actor is taken only from the verified principal, never from a request body or header. User actions set `actor_type = USER` and `actor_user_id` to the principal's user id. System actions (purge jobs, migrations) set `actor_type = SYSTEM`, leave `actor_user_id` null, and use a descriptive action name such as `system.attendance.purge`; they never write a synthetic UUID as the actor. There is no impersonation in the MVP; a delegated action records both the actor and the target in `metadata`. Tenant comes from the context.

**Append-only.** The application role has `INSERT` and `SELECT` on `audit_logs` only, with no `UPDATE`/`DELETE` grant; a test asserts that update and delete attempts fail. Audit rows are written in the same transaction as the business change where atomicity matters, and are readable only with `audit_log:read`.

**Retention (AUD-P-04, approved with conditions by D-026).** Audit retention is **365 days by default, configurable** for the demo. D-026 approves this value with conditions: production retention still requires legal/regulatory verification before it is treated as compliant, and no universal compliance is claimed. The purge job deletes only rows older than the configured window, is idempotent, records counts (not row contents), and must not touch attendance or leave records. It runs as a scheduled backend job with `actor_type = SYSTEM` and a descriptive action such as `system.audit.purge`; it never writes a synthetic UUID as actor. The configured value is a deployment setting, not hardcoded.

**Redaction.** Never recorded: plaintext or hashed passwords/temporary passwords, access or refresh tokens or their hashes, signing keys, precise GPS coordinates, or full personal-data payloads. `before`/`after` are populated from an explicit per-action whitelist, and sensitive free text (for example a leave reason) is omitted or summarized unless an audit requirement needs it.

### 8.11 SYS acceptance criteria

Each criterion is testable at the API/integration layer with real PostgreSQL unless stated otherwise.

**Authentication.**

| ID | Given | When | Then |
|---|---|---|---|
| AC-SYS-AUTH-01 | A valid session | 15 minutes pass without refresh | The access token is rejected with `401 AUTH_TOKEN_EXPIRED`; one refresh restores access. |
| AC-SYS-AUTH-02 | A valid refresh token | A refresh succeeds | The old token is rotated, a new one is issued, and only hashes are stored. |
| AC-SYS-AUTH-03 | A rotated refresh token | It is re-presented within 30 seconds | The same immediate successor credential is returned without family revocation, further rotation or a change to committed timestamps or expiry (D-057). |
| AC-SYS-AUTH-04 | A rotated refresh token | It is re-presented after 30 seconds | The family and session are revoked, `token.reuse_detected` is audited, and `401 AUTH_TOKEN_REUSED` is returned. |
| AC-SYS-AUTH-05 | A session authenticated 30 days ago | Refresh is attempted | Refresh is refused and re-login is required regardless of the sliding window. |
| AC-SYS-AUTH-06 | The signing key is rotated | A token signed with the previous `kid` is presented during overlap | It verifies; after overlap it is rejected; an unknown `kid` is always rejected. |
| AC-SYS-AUTH-07 | An inactive account | Login with a **wrong** password is attempted | `401 AUTH_INVALID_CREDENTIALS` (no disabled-state disclosure). |
| AC-SYS-AUTH-08 | An inactive account | Login with the **correct** password is attempted | `403 AUTH_ACCOUNT_DISABLED`. |
| AC-SYS-AUTH-09 | One account | A 6th failed login occurs within 15 minutes | It returns `429 AUTH_RATE_LIMITED`. |
| AC-SYS-AUTH-10 | One account | 10 failed logins occur within 15 minutes | The account is locked for 15 minutes; after expiry login works again; there is no permanent lock. |
| AC-SYS-AUTH-11 | One source IP across accounts | 21 attempts occur within 15 minutes | `429 AUTH_RATE_LIMITED` for the IP limit. |
| AC-SYS-AUTH-12 | A web client with the refresh cookie | Refresh is called without the double-submit token or with a foreign Origin | The request is rejected; the cookie is not honored. |
| AC-SYS-AUTH-13 | A stored password hash | It is inspected | It is Argon2id with `m=19456`, `t=2`, `p=1`; no plaintext is stored or logged. |
| AC-SYS-AUTH-14 | A password shorter than 12 characters or otherwise failing D-022 | It is submitted on change/reset/provisioning | `400 AUTH_PASSWORD_POLICY`; the password is not stored or logged. |
| AC-SYS-AUTH-15 | A valid refresh token | It is rotated | `sid`/family id is unchanged; the successor row has the same `family_id`; the predecessor's `replaced_by_session_id` points to the successor. |
| AC-SYS-AUTH-16 | A change-password request whose confirmation does not match | It is submitted | `422 VALIDATION_FAILED` (non-policy validation), not `400 AUTH_PASSWORD_POLICY`. |
| AC-SYS-AUTH-17 | A session family whose `absolute_expires_at` has passed | Refresh is attempted with an otherwise valid sliding token | Refresh is refused (`401 AUTH_SESSION_REVOKED`), the family is revoked, and re-login is required; no successor can extend the cap. Cleanup has not deleted the anchor before that time. |
| AC-SYS-AUTH-18 | A user authenticated in family A with other active families B/C | A self-service password change succeeds in A | A stays usable; B/C are revoked; their refresh fails with `401 AUTH_SESSION_REVOKED`; `auth.password.changed` and revocation counts/reason are audited without passwords, tokens, or secrets. |
| AC-SYS-AUTH-19 | A Web, Mobile, or API login request | `company_code` is omitted | `400 COMPANY_CODE_REQUIRED`; no session is created; effective only after D-019 Amendment V4 approval. |
| AC-SYS-AUTH-20 | A login request | `company_code` is present but malformed (not canonical ASCII `[a-z0-9-]`, or outside 3–63 characters) | `400 BAD_REQUEST`; the request is rejected before tenant/account resolution; effective only after V4 approval. |
| AC-SYS-AUTH-21 | A login request with a well-formed `company_code` | `email` is malformed | `422 VALIDATION_FAILED`; the response does not disclose tenant or account existence; effective only after V4 approval. |
| AC-SYS-AUTH-22 | Two tenants each have an account with the same normalized email | Login supplies tenant A's `company_code` and that email with A's correct password | Only tenant A's account is resolved and authenticated; tenant B's password, lockout counters, and sessions are unchanged; no cross-tenant email search occurs; effective only after V4 approval. |
| AC-SYS-AUTH-23 | No tenant matches the supplied `company_code`, or the email is unknown within it | A login is attempted | `401 AUTH_INVALID_CREDENTIALS` with dummy Argon2 verification and the same response shape as a wrong password; tenant existence is never disclosed; effective only after V4 approval. |

AC-SYS-AUTH-19…23 express the proposed D-019 Amendment V4 contract. They become binding only after final V4 approval and do not authorize SYS-001 implementation.

**Tenant isolation.**

| ID | Given | When | Then |
|---|---|---|---|
| AC-SYS-TEN-01 | Tenant A principal | It reads/updates a tenant B record by id | `404`/zero rows; no B data is returned or changed. |
| AC-SYS-TEN-02 | Tenant A context | A create carries `tenant_id = B` in body or header | `400 TENANT_CONTEXT_FORBIDDEN`; nothing is written to B. |
| AC-SYS-TEN-03 | Tenant A context | A nested `connect` targets a B record | Rejected by the extension/FK; no cross-tenant row. |
| AC-SYS-TEN-04 | No tenant context | A repository query runs | It fails closed; no unscoped query executes. |
| AC-SYS-TEN-05 | Tenant A context | `findUnique` is called without a tenant-composite key | The call is rejected by design/lint; isolation never relies on a post-fetch check. |
| AC-SYS-TEN-06 | Tenant A context | Raw SQL omits the tenant predicate | Review/lint flags it; the statement is not merged. |
| AC-SYS-TEN-07 | Two concurrent requests for A and B | They run through `AsyncLocalStorage` | Each sees only its own tenant; no context leaks across async boundaries. |
| AC-SYS-TEN-08 | Tenant A context | An aggregate/count/dashboard query runs | Totals include A only. |
| AC-SYS-TEN-09 | Access token claims `tid = A` | The stored session/user tenant is B | The session is revoked and the request rejected. |

**Audit.**

| ID | Given | When | Then |
|---|---|---|---|
| AC-SYS-AUD-01 | A security-relevant action | It succeeds or fails | An audit row records actor/actor_type, tenant, action, entity, outcome, request id, and timestamp. |
| AC-SYS-AUD-07 | A system job (for example the purge job) | It writes an audit row | `actor_type = SYSTEM`, `actor_user_id` is null, and the action is descriptive; no synthetic UUID is used. |
| AC-SYS-AUD-02 | A business transaction | It rolls back | No audit row is left behind (same-transaction write). |
| AC-SYS-AUD-03 | The application role | It attempts `UPDATE` or `DELETE` on `audit_logs` | The attempt fails due to missing grants. |
| AC-SYS-AUD-04 | A login failure, password reset, or token reuse | It is audited | No password, token, token hash, or precise coordinate appears in the audit payload or application logs. |
| AC-SYS-AUD-05 | Rows older and newer than the configured retention | The purge job runs | Only expired rows are deleted; counts are audited; attendance/leave data is untouched; a second run is a no-op. |
| AC-SYS-AUD-06 | A request body claiming a different actor | It is audited | The recorded actor is the verified principal, not the claimed value. |
| AC-SYS-AUD-08 | A session and an audit event are stored | Their rows are inspected | Both store a keyed HMAC-SHA-256 `ip_hash`; no raw IP address is persisted (D-033, KI-008). |

## 9. Observability

- **Audit log:** required in the MVP even without a UI ([[HRIS-MVP-demo]] §4).
- **Application logs:** structured, with request id, tenant id (not personal data), route, status, and latency. No tokens, coordinates, or credentials.
- **Metrics/health:** basic health endpoint; metrics, tracing, and alerting are **TODO** and not MVP-blocking.
- **Error tracking:** must redact sensitive fields before external reporting (**TODO**).

## 10. Alternatives and trade-offs

| Topic | Chosen | Alternative | Why chosen / status |
|---|---|---|---|
| Tenant isolation | Shared schema + Prisma extension + composite FKs | PostgreSQL RLS | D-009 chooses the extension for MVP; RLS is deferred hardening. |
| Auth | Short JWT access + rotating refresh sessions | Server sessions only | D-008; supports both web cookie and Flutter secure storage. |
| Tenant context | AsyncLocalStorage | Pass tenant through every function | Less error-prone and keeps tenant out of DTOs; requires careful async-context testing. |
| Module boundaries | Modular monolith with public module services | Microservices | Approved stack and MVP simplicity; no distributed overhead. |
| Attendance source | `AttendanceProvider` interface, GPS adapter first | GPS logic hardwired in domain | Future adapters (fingerprint/QR) without changing domain rules. |
| Leave approval | Row-locked transaction | Optimistic check only | Prevents double deduction under concurrency. |
| Daily summary | Derived first-in/last-out | Mutable per-event state | Matches D-006 and keeps events append-only. |

## 11. Rollout/migration

### 11.1 Current state

No application source, Prisma schema, or migrations exist in this repository as of this document. This is a design, not implementation evidence.

### 11.2 Delivery sequence

Follow [[HRIS-MVP-demo#7. Urutan Pengerjaan]]: monorepo/database/Prisma setup → login and roles → organization and employees → attendance API → leave API → dashboard → fictional seed data and demo reset → end-to-end device test.

### 11.3 Seed/demo data

- Fictional company with approximately 50 employees (D-012), deterministic and reproducible.
- Demo accounts for Company Admin, HR Admin, Manager, and Employee.
- Fictional work locations with coordinates and IANA timezones; no real employee data or real personal data.
- A repeatable demo reset that restores the baseline without touching non-demo data.
- Company profile details (name, departments, structure) are **TODO** ([[HRIS-MVP-demo]] Annex A.5).

### 11.4 Testing layers

Aligned with [[TEST-STRATEGY]]:

| Layer | Scope |
|---|---|
| Unit | Domain policies: haversine/radius/accuracy, lateness with grace, working-day count, available balance, status transitions, permission predicates. |
| Integration (real PostgreSQL) | API + Prisma extension + composite FKs + transactions + row locks. Use Docker Compose PostgreSQL (D-011); do not substitute SQLite, since it cannot reproduce tenant constraints, locking, or timezone behavior. |
| Contract | OpenAPI generation and drift gate; client compatibility. |
| E2E | Seven-step MVP journey through the API. |
| Security negative matrix | Cross-tenant, self-approval, role escalation, client tenant input, append-only violations. |
| Timezone | UTC storage round-trips for WIB/WITA/WIT work locations. |

### 11.5 Migration risks

- Adding composite FKs and tenant columns to existing data would require a backfill and validation; there is no data yet, so this is a design guardrail for future changes.
- Prisma extension coverage must be verified whenever a tenant-owned model is added.
- Append-only enforcement at the database level needs careful migration testing.
- No destructive database operation may be run without explicit authorization.

## 12. Blocking vs deferrable items, risks, and open questions

### 12.1 Blocks implementation

- Final [[API-CONTRACT]]: endpoint paths, DTO fields, error codes/envelope, pagination.
- Final [[DATABASE-DESIGN]]: schema, tenant constraints, indexes, summary strategy (ledger is now fixed as `leave_balance_transactions`).
- Token lifetimes, cookie/CSRF details, and rate-limit thresholds are baselined in §8.8; only upstream reconciliation in [[AUTHENTICATION-ARCHITECTURE]]/[[SECURITY-DESIGN]]/ADR-004 remains (§12.5). The password policy is decided by D-022.
- Attendance open questions that change behavior: radius boundary (OQ-ATT-03), repeated events and clock-out without clock-in (OQ-ATT-04), timezone edge cases (OQ-ATT-05).
- Leave open questions that change behavior: negative balance (OQ-LEV-05), holidays definition (OQ-LEV-08), revalidation semantics (OQ-LEV-07). Approved-cancellation balance (OQ-LEV-02) is now decided by D-024; location retention (OQ-ATT-01) by D-023.

### 12.2 Deferrable

- PostgreSQL RLS hardening.
- Redis/BullMQ, notifications, object storage.
- Half-day leave (D-016), multi-level approval, attendance correction/approval, team attendance view.
- Metrics/tracing and audit UI.

### 12.3 Risks

| Risk | Mitigation |
|---|---|
| Prisma extension bypass (raw SQL, `findUnique`, nested writes) | Registry test, composite FKs, raw SQL policy, code review. |
| AsyncLocalStorage context loss/leak across async boundaries | Context set only in the guard; integration tests for concurrent tenants. |
| Double deduction under concurrent approval | Row lock + revalidation + transaction. |
| Duplicate attendance events under retry | Unique idempotency constraint + conflict handling. |
| GPS spoofing | Open (OQ-ATT-06); server-side radius is necessary but not sufficient. |
| Timezone/DST mistakes | Store UTC, convert with IANA zone, test WIB/WITA/WIT. |
| Stale JWT after role change | Session/version check in guard; short access-token lifetime. |
| Client trusted for distance/accuracy | Server computes haversine; accuracy is a gate, never a radius extension. |
| Contract drift between web/mobile/backend | OpenAPI drift gate in CI. |

### 12.4 Open questions

Tracked in [[SRS-ATTENDANCE#15. Open questions]], [[SRS-LEAVE#15. Open questions]], [[PERMISSION-MATRIX#9. Open questions]], and [[HRIS-MVP-demo]] Annex A.5. This document does not resolve them.

### 12.5 Contract validation against DATABASE-DESIGN and API-CONTRACT

The backend contract was checked again on 2026-12-18 against [[DATABASE-DESIGN]], [[API-CONTRACT]], `openapi.yaml`, [[AUTHENTICATION-ARCHITECTURE]], [[SRS-LEAVE]], [[PERMISSION-MATRIX]], and [[ADR-004-sys-security-parameters]]. Confirmed consistent: available = `entitlement_days − used_days − pending_days`; `leave_balance_transactions` as the append-only ledger with `(tenant_id, idempotency_key)` uniqueness; row-locked approval with request-then-balance lock order; RFC 9457 error envelope with the `code` extension and `TENANT_CONTEXT_FORBIDDEN`/`404` tenant semantics.

**Former mismatches — verified resolved:**

| Former item | Current evidence | Status |
|---|---|---|
| Login DTO lacked `company_code` | [[API-CONTRACT#2. Authentication and authorization]] and `LoginRequest` now require the canonical `company_code`; `openapi.yaml` `LoginRequest` requires it; [[AUTHENTICATION-ARCHITECTURE#4.3 Login]] documents company_code-first resolution (D-049). | RESOLVED |
| Password-reset path/status conflicted (`/reset-password`, `202`, server-generated) | [[API-CONTRACT#4. Endpoint index]] and [[AUTHENTICATION-ARCHITECTURE]] §4.6/§7 use `POST /users/{userId}/password-reset`, admin-supplied password, `204`; `openapi.yaml` declares the path. | RESOLVED |
| [[DATABASE-DESIGN#8.4 Leave balance transaction and row locking]] left approved-cancellation restoration open | §8.4 now implements D-024: `used_days -= returned`, `cancel-approved:{request_id}` ledger key, audit; OQ-LEV-02 marked resolved. | RESOLVED |
| Overlap status set not stated | [[DATABASE-DESIGN#8.3 Leave overlap prevention]] excludes only `PENDING`/`APPROVED`; [[SRS-LEAVE#9.3 Semantik saldo (D-018, D-024)]] states `PENDING`/`APPROVED` reserve and `REJECTED`/`CANCELLED` do not. | RESOLVED |
| [[SRS-LEAVE]] A1/A2 rejection wording predated D-018 | A1/A2 now say the pending reservation is released exactly once and `used_days` is unchanged, with an idempotent ledger entry. | RESOLVED |
| Auth cookie/CSRF/token parameters listed as open | [[AUTHENTICATION-ARCHITECTURE#8.1 Web cookie and CSRF]] now specifies `SameSite=Lax`, `Path=/auth`, and Origin/Referer + double-submit; [[SECURITY-DESIGN]] §6/§11 cite [[ADR-004-sys-security-parameters]] AUTH-P-01…12. | RESOLVED |
| Work-location endpoint/permission split absent from the contract | [[API-CONTRACT#4. Endpoint index]] splits identity (`work_location:manage`) from policy (`attendance_config:manage`) with reads accepting either; `openapi.yaml` declares `/work-locations/{id}/attendance-policy`; [[PERMISSION-MATRIX#3. Permission catalog]] agrees. | RESOLVED |
| Audit field naming and retention | [[DATABASE-DESIGN#4.4 audit_logs]] now uses `metadata`, `request_id`, and `ip_hash`; 365-day configurable demo retention is documented in DATABASE §9 and [[SECURITY-DESIGN]]. D-026 now approves the demo value with conditions (production legal/regulatory verification still required), so founder approval of AUD-P-04 is no longer pending. | RESOLVED |

**Residual open items (not resolved by this document):**

- **`actor_type` column.** RESOLVED: [[DATABASE-DESIGN#4.4 audit_logs]] now has `actor_type` (`USER` | `SYSTEM`) with nullable `actor_user_id`, matching §8.10 and AUD-P-02.
- **`POST /work-locations` ownership.** RESOLVED: `work_location:manage` in [[API-CONTRACT#4. Endpoint index]] and [[PERMISSION-MATRIX]]; `employee:manage` applies only to read-only reference reads.
- **`is_active` request schema.** RESOLVED: published under `work_location:manage` in `WorkLocationUpdateInput` ([[API-CONTRACT#4. Endpoint index]], `openapi.yaml`).

These items are outside this document's ownership and are recorded here for the orchestrator to route.

**Closed by founder decisions D-029…D-033 (2026-12-18):**

| Item | Decision | Status |
|---|---|---|
| Account-creation authority (OQ-EMP-05) | D-029: `user:provision`; HR Admin provisions an Employee account for an existing employee, Employee role only, tenant-scoped and audited; Company Admin keeps `user:manage`. | RESOLVED |
| Status-transition matrix and rehire (OQ-EMP-04) | D-030: deferred outside Slice 1; basic creation and profile management only. | DEFERRED (documented) |
| Manager employee list vs. detail (OQ-EMP-12) | D-058: self-list under `employee:read:own`; D-031: direct-report detail under `employee:read:team`. | RESOLVED |
| SYS technical defaults | D-032: ADR-004 defaults approved as the MVP baseline, configurable; Argon2id benchmark before production; production security review mandatory. | RESOLVED |
| Raw session IP vs. audit `ip_hash` (KI-008) | D-033: no raw IP; keyed HMAC-SHA-256 `ip_hash` in audit and sessions; the session column is reconciled to `ip_hash`. | RESOLVED (strategy); DATABASE column rename tracked outside this document |

## Related documents

- [[DECISION-REGISTER]]
- [[SYSTEM-ARCHITECTURE]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[SECURITY-DESIGN]]
- [[ADR-004-sys-security-parameters]]
- [[PERMISSION-MATRIX]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[TEST-STRATEGY]]
- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[DOCUMENTATION-STANDARDS]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-17 | Created backend architecture design from approved decisions D-005/D-006/D-007/D-008/D-009/D-011/D-014/D-015, mapping them to NestJS modules, tenant isolation, authentication/authorization, attendance/leave domains, and testing. Contract-dependent details marked TODO. | BE |
| 2026-12-17 | Reconciled decisions D-017–D-024 and review findings: pending-release semantics and overlap statuses (H-02/M-05), `leave_balance_transactions` ledger (M-06), password-reset 204 with admin-supplied temporary password (FD-01/H-01), company-code login and no-disclosure (FD-03/M-01), canonical error registry (M-03), work-location field ownership (M-07), location retention/purge (FD-07), approved-cancellation ledger/audit (FD-08), and a contract-validation open-item list (§12.5). Status remains proposed. | BE |
| 2026-12-18 | Added the SYS parameter baseline (§8.8 auth, §8.9 tenant lifecycle/transactions/raw SQL, §8.10 audit contract/append-only/365-day retention/redaction) with testable acceptance criteria (§8.11); documented the work-location identity vs attendance-policy services and company-settings service (§5.5); re-verified §12.5, marking all five former mismatches RESOLVED and listing the remaining upstream contract items. Aligned the auth/audit baseline with [[ADR-004-sys-security-parameters]]. Status remains proposed. | BE |
| 2026-12-18 | Final review fixes: audit actor model with nullable `actor_user_id` + `actor_type` (`USER`/`SYSTEM`, no synthetic UUID for jobs); audit fields renamed to `request_id`, `ip_hash`, `metadata`; stale contract claims corrected (work-location identity/policy split, `SameSite=Lax` + CSRF); `is_active` kept under `work_location:manage`. §12.5 re-verified. Status remains proposed. | BE |
| 2026-12-18 | Added the EMP module backend contract (§5.6): module dependencies `EMP → SYS, ORG`, service methods, DTO validation, tenant-scoped repository, manager-scope checks, account-link transaction, duplicate/404 handling, soft deactivation, no delete, audit events, cursor pagination (max 100), known contract mismatches, and `AC-EMP-BE-001…016`. Updated audit retention to AUD-P-04 approved with conditions by D-026 and re-verified the §12.5 retention row. Status remains proposed. | BE |
| 2026-12-18 | Aligned §5.6 with the final EMP contract: `employee_no` only (no `employee_number` recommendation), five-value status enum with `ACTIVE` default and `ACTIVE`/`PROBATION`/`CONTRACT` only on create, required `join_date`, §7 error semantics (`400` malformed/tenant, `422` semantic, `409` duplicate/state, `404` missing/cross-tenant), `employee:read:team`/`employee:read:own` scopes, and `users.employee_id` as the single authoritative account link. Added `AC-EMP-BE-017/018`. Status remains proposed. | BE |
| 2026-12-18 | Final SYS/EMP review fixes: removed the outdated §5.6.11 mismatch table (M-5); marked status-lifecycle side effects as TODO pending OQ-EMP-04 (M-6); mapped `EMP_MANAGER_SELF`/`EMP_MANAGER_CYCLE`/`EMP_INVALID_REFERENCE` to `422`, kept `404` for path resources and `400` for malformed/tenant (H-1); marked nested account creation and its transaction as BLOCKED on OQ-EMP-05 (H-2); specified malformed cursor `400 BAD_REQUEST` and out-of-range limit `422` (M-4); added `AC-EMP-BE-019/020`. Status remains proposed. | BE |
| 2026-12-18 | Applied founder decisions D-029…D-033: documented `user:provision` (HR Admin, Employee role only, `403` for other roles, tenant-scoped, audited `user.provisioned`) and the EMP/SYS boundary; marked status transition/rehire as deferred (D-030); made manager `employee:read:team` detail-only with no list (D-031); recorded ADR-004 defaults as the approved MVP baseline with an Argon2id pre-production benchmark and mandatory production security review (D-032); removed raw IP in favor of keyed HMAC-SHA-256 `ip_hash` for audit and sessions (D-033, KI-008). Updated §12.5 and EMP/SYS ACs. Status remains proposed. | BE |
| 2026-12-18 | Final provisioning reconciliation: fixed the endpoint to `POST /employees/{id}/account` (SYS-owned, `user:provision`), aligned request fields (`email`, `temporary_password`), fixed Employee role, `201` response, `403` other roles, `404` cross-tenant, `409` duplicate link. Status remains proposed. | BE |
| 2026-12-18 | H-1 fix: `POST /employees/{id}/account` is guarded only by `user:provision` (HR Admin) and always creates an EMPLOYEE account; Company Admin does not call it and keeps full user/role management via `user:manage` on separate surfaces; HR Admin never gets `user:manage`. Corrected §4.2, §5.6.7, and §5.6.10 (`employee.created` no longer implies account creation; added `user.provisioned`). Status remains proposed. | BE |
| 2026-12-18 | TASK-SYS-001 contract reconciliation: password-policy violations now map to `400 AUTH_PASSWORD_POLICY`, while `422 VALIDATION_FAILED` is limited to non-policy request validation (missing/unknown field, wrong type, confirmation mismatch); `sid` documented as the stable refresh-token family id (`sessions.family_id`) with `replaced_by_session_id` chaining rows across rotation. Updated §4.2, §8.8, and added `AC-SYS-AUTH-14…16`. Status remains proposed. | BE |
| 2026-12-18 | TASK-SYS-001 H-1 fix: documented `absolute_expires_at` as the immutable family anchor copied to successors and `rotated_at` on the predecessor; refresh is refused after the absolute cap regardless of sliding expiry; the 30-second grace is bounded by `rotated_at`; cleanup never deletes the anchor before `absolute_expires_at`. Updated §4.2/§8.8, added `AC-SYS-AUTH-17`, and noted the schema/migration change belongs to implementation. Status remains proposed. | BE |
| 2026-12-18 | Finalized the error-code residual and D-034: replaced the non-canonical session-expired code with the canonical `AUTH_SESSION_REVOKED` (401); documented self-service password change revoking all other active session families while preserving the current family, with other families' refresh failing as revoked and `auth.password.changed` plus revocation counts/reason audited without secrets. Updated §4.2/§8.8 and added `AC-SYS-AUTH-18`. Status remains proposed. | BE |
| 2026-12-20 | D-049: login contract updated to mandatory canonical `company_code` (no cross-tenant email search), 400/422 mappings documented, and `AC-SYS-AUTH-19…23` added for the approved target. Status remains proposed pending implementation. | orchestrator |
| 2026-12-29 | Aligned Manager list and detail enforcement with D-058 and refresh retry acceptance with D-057. | BE |
| 2026-12-30 | Updated product display name under D-059. | orchestrator |
