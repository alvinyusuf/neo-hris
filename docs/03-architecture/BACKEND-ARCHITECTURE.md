---
id: ARCH-BACKEND-001
type: system-design
status: proposed
owner: BE
created: 2026-12-17
updated: 2026-12-17
tags: [hris, backend, nestjs, prisma, architecture]
---

# System Design — Backend Architecture (NestJS)

> Status: **proposed**. This document translates founder-approved decisions into a backend implementation design. It is not an implementation contract until reviewed and approved. Details that depend on the final [[API-CONTRACT]] or [[DATABASE-DESIGN]] are marked **TODO**. No application code exists yet; nothing here is implementation evidence.

## 1. Context and scope

### 1.1 Purpose

Define how the Neoprism HRIS backend is structured and how it enforces the approved security, tenant-isolation, attendance, and leave behaviors. The backend is a NestJS modular monolith on PostgreSQL with Prisma, serving the Next.js web app and the Flutter ESS app through an OpenAPI contract.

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
| D-019 Tenant login resolution | Login uses company code + email + password; company code optional when the email is unique, required when ambiguous; no tenant disclosure in errors. |
| D-022 Password policy | Minimum 12 characters, passphrases allowed, no composition rules, Argon2id, rate limiting, no forced periodic expiry. |
| D-023 Location data retention | Configurable retention (demo 90 days) with a documented purge strategy; precise location separated from attendance business facts where feasible. |
| D-024 Approved leave cancellation | HR Admin or authorized Company Admin cancels approved leave; only unused days returned exactly once with ledger and audit. |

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
      sys/        # identity, users, roles, permissions, tenant/company settings, auth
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
Request fields: `email`, `password`, and optional `company_code`. There is no client-supplied `tenant_id`; tenant context is resolved server-side during login, before authentication succeeds.

1. Resolve the tenant: if `company_code` is supplied, it selects the tenant and the email is matched within it; if omitted, the email is matched across tenants and is accepted only when it identifies exactly one tenant. If the email exists in multiple tenants and no `company_code` was supplied, fail with the generic credential error (do not list or hint at tenants).
2. Validate credentials with Argon2id verification against the stored hash; perform dummy-hash timing equalization when the user is not found.
3. Reject inactive/deactivated users or tenants.
4. Authentication errors are generic and identical whether the tenant, user, or password is wrong: the response never discloses tenant existence, tenant membership, or which factor failed.
5. If the account has a forced password change (admin reset, D-017), issue only a restricted token/session that can reach the change-password operation; no normal permissions.
6. Otherwise create a session and issue a short-lived access token plus a rotating refresh token.
7. Web refresh token is delivered in a secure, httpOnly cookie; Flutter receives it through the defined API contract and stores it in secure storage.

Password policy (D-022): minimum 12 characters, passphrases supported, no mandatory composition rules, Argon2id hashing, authentication rate limiting, and no forced periodic expiration in the MVP. The only forced change is after an admin reset. Token lifetimes, cookie attributes, and rate-limit thresholds remain open ([[AUTHENTICATION-ARCHITECTURE]], [[SECURITY-DESIGN]]).

**Refresh (rotation)**
1. Validate the refresh token by hash against the session record.
2. Detect reuse: a rotated/revoked token presented again revokes the session family and raises an audit security event.
3. Issue a new refresh token, store only its hash, and rotate.
4. Issue a new short-lived access token.

**Logout / revocation**
- Revoke the current session (or all sessions for admin reset/deactivation). Access tokens are short-lived; the guard checks session validity so revocation takes effect on the next request.

**Admin reset (D-017)**
- Endpoint: `POST /users/{userId}/password-reset`, body `{ temporary_password, reason? }`, guarded by `user:manage`.
- The administrator supplies the temporary password; the server validates it against the password policy (D-022), stores only its Argon2id hash, sets `must_change_password = true`, and revokes all sessions for that user.
- Response is `204 No Content`: the temporary password is never echoed in the response and never written to logs, audit payloads, or error details. The administrator communicates it out-of-band; email delivery is deferred.
- Next login only allows changing the password. Session revocation is effective immediately because the guard checks session validity on every request.

Token lifetimes, cookie attributes, and rate-limit thresholds are **TODO** ([[SECURITY-DESIGN]], [[HRIS-MVP-demo]] Annex A.5).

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

**Recorded:** actor user id, tenant id, action, resource type/id, outcome, timestamp, request/trace id, and redacted change summary. Security events include login failures, refresh reuse, password reset, role/permission changes, deactivation, and leave decisions/cancellations.

**Never logged:** passwords or temporary passwords, access/refresh tokens or their hashes, precise GPS coordinates, full personal data payloads, and leave reasons or other sensitive free text beyond what an audit requirement needs. Attendance coordinates are business data stored in `attendance_events` under access control, not application logs.

**Location retention and purge (D-023).** Precise location data (coordinates, accuracy, computed distance) is retained for a configurable window (demo: 90 days) and then purged by a backend purge job, while non-location attendance facts (employee, date, in/out times, lateness) are kept as business records. The backend owns: honoring the configured retention value, running the purge, and keeping precise location separable from attendance facts so it can be purged without destroying the business record. Production retention requires legal/regulatory verification; 90 days is not claimed as universally compliant. The exact purge job schedule and audit-log retention remain **TODO** ([[SECURITY-DESIGN]], OQ-ATT-01).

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
- Token lifetimes, cookie/CSRF details, and rate-limit thresholds ([[SECURITY-DESIGN]]); the password policy itself is decided by D-022.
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

The backend contract was checked against [[DATABASE-DESIGN]] and [[API-CONTRACT]]. Confirmed consistent: available = `entitlement_days − used_days − pending_days`; `leave_balance_transactions` as the append-only ledger with `(tenant_id, idempotency_key)` uniqueness; row-locked approval with request-then-balance lock order; RFC 9457 error envelope with the `code` extension and `TENANT_CONTEXT_FORBIDDEN`/`404` tenant semantics.

Remaining mismatches, listed as open items rather than silently assumed:

- **Login DTO:** [[API-CONTRACT]] `LoginRequest` currently lists `email` + `password` only; D-019 adds optional `company_code`. The contract must be updated by the contract owner (SA).
- **Password-reset endpoint:** [[API-CONTRACT]] uses `POST /users/{userId}/password-reset`, while [[AUTHENTICATION-ARCHITECTURE#4.6 Admin-assisted password reset (D-014)]] still shows `POST /users/{id}/reset-password` returning `202` and a server-generated password. D-017 requires an admin-supplied password and `204`; the authentication document needs the same correction (SA-owned).
- **Approved-cancellation reversal:** [[DATABASE-DESIGN#8.4 Leave approval transaction and row locking]] still marks `used_days` restoration on approved cancellation as open (OQ-LEV-02); D-024 now decides it (return only unused days, exactly once, with ledger/audit). The database section should be updated (SA-owned).
- **Overlap status set:** neither [[DATABASE-DESIGN]] nor [[SRS-LEAVE]] states explicitly that only `PENDING`/`APPROVED` requests block overlap; this document applies D-018 but the rule should be written into the data and business documents (SA/BA-owned).
- **Rejection wording:** [[SRS-LEAVE]] A1 ("saldo tidak berubah") and A2 predate D-018's explicit pending-release wording; they should be aligned by BA to avoid ambiguity ("used unchanged, pending released").

These items are outside this document's ownership and are recorded here for the orchestrator to route.

## Related documents

- [[DECISION-REGISTER]]
- [[SYSTEM-ARCHITECTURE]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[SECURITY-DESIGN]]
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
