---
id: ARCH-API-001
type: api-contract-index
status: proposed
owner: SA
created: 2026-12-15
updated: 2026-12-17
tags: [hris, api, openapi, rest]
---

# API Contract

> **Status: proposed.** Conventions are recorded in [[ADR-003-api-contract-conventions]]. The machine-readable contract is `openapi.yaml` in this folder. Endpoint details that are not decided are marked **TODO** and must not be invented by implementers.

## 1. Scope and source requirements

- REST API for web (Next.js) and mobile (Flutter) consumers of the MVP modular monolith.
- Sources: [[SRS-ATTENDANCE]], [[SRS-LEAVE]], [[PERMISSION-MATRIX]], [[HRIS-MVP-demo]], and decisions D-005, D-006, D-007, D-008, D-009, D-014, D-015 in [[DECISION-REGISTER]].
- Base path: `/api/v1` (path versioning, [[ADR-003-api-contract-conventions]]).
- Machine-readable contract: `docs/03-architecture/openapi.yaml` (OpenAPI 3.1).

## 2. Authentication and authorization

- **Login:** `POST /auth/login` with `{ email, password, company_code? }`. The tenant is resolved server-side (D-019): `company_code` is optional when the email maps to exactly one tenant and is sent by hosted clients when it maps to several. Ambiguous resolution returns the generic `AUTH_INVALID_CREDENTIALS`.
- **Access token:** short-lived JWT `Bearer` in the `Authorization` header. The tenant and user identity are claims of the authenticated principal.
- **Refresh token:** rotating refresh token, hashed at rest, with reuse detection (D-008). Web receives it as a secure `httpOnly` cookie; Flutter stores it in secure storage and sends it in the refresh request body.
- **Password hashing:** Argon2id (D-008).
- **Password policy:** minimum 12 characters, passphrases allowed, no mandatory composition, rate limiting, no periodic expiry (D-022).
- **Admin reset:** the administrator supplies a temporary password; the server validates policy, stores only the Argon2id hash, revokes all sessions, sets `must_change_password = true`, and returns `204` with no body. The password is never returned or logged (D-014, D-017).
- **Authorization:** permission-based checks (`<resource>:<action>[:<scope>]`) enforced by route guards plus service-level object scoping ([[PERMISSION-MATRIX]] §7). Manager scope is direct reports only; HR Admin is tenant-wide; Company Admin is company-level administrative (D-015).
- **Tenant:** always derived from the principal. Any client-supplied `tenant_id` (body, query, or header) is rejected with `400 TENANT_CONTEXT_FORBIDDEN` (D-009). A cross-tenant resource identifier returns `404`.

## 3. Endpoints

Legend: permission names follow [[PERMISSION-MATRIX]] (proposed naming). "Self/Team/Tenant" is object scoping enforced in the service layer.

| Method | Path | Purpose | Permission |
|---|---|---|---|
| POST | `/auth/login` | Authenticate and issue access + refresh token | Public |
| POST | `/auth/refresh` | Rotate refresh token and issue a new access token | Refresh token required |
| POST | `/auth/logout` | Revoke the current session | Authenticated |
| GET | `/auth/me` | Current principal, role, and permissions | Authenticated |
| POST | `/auth/change-password` | Change own password (forced after admin reset) | Authenticated |
| POST | `/users/{userId}/password-reset` | Admin sets a temporary password; 204, never returned | `user:manage` |
| GET | `/employees` | List employees | `employee:manage` |
| POST | `/employees` | Create employee (and optionally an account) | `employee:manage` |
| GET | `/employees/{id}` | Employee detail | `employee:manage` or self |
| PATCH | `/employees/{id}` | Update employee / status (deactivate) | `employee:manage` |
| GET | `/employees/{id}/emergency-contacts` | List emergency contacts | `employee:manage` or self |
| POST | `/employees/{id}/emergency-contacts` | Add emergency contact | `employee:manage` or self |
| PATCH | `/employees/{id}/emergency-contacts/{contactId}` | Update emergency contact | `employee:manage` or self |
| DELETE | `/employees/{id}/emergency-contacts/{contactId}` | Remove emergency contact | `employee:manage` or self |
| GET | `/departments` | List departments | `employee:manage` |
| POST | `/departments` | Create department | `employee:manage` |
| GET | `/departments/{id}` | Department detail | `employee:manage` |
| PATCH | `/departments/{id}` | Update department | `employee:manage` |
| GET | `/positions` | List positions | `employee:manage` |
| POST | `/positions` | Create position | `employee:manage` |
| GET | `/positions/{id}` | Position detail | `employee:manage` |
| PATCH | `/positions/{id}` | Update position | `employee:manage` |
| GET | `/work-locations` | List work locations | `employee:manage` or `attendance_config:manage` |
| POST | `/work-locations` | Create work location (geofence, timezone, schedule override) | `attendance_config:manage` |
| GET | `/work-locations/{id}` | Work location detail | `employee:manage` or `attendance_config:manage` |
| PATCH | `/work-locations/{id}` | Update radius, accuracy, grace, schedule, working days, timezone | `attendance_config:manage` |
| GET | `/company-settings` | Read tenant-level settings and policy defaults | `company_settings:manage` |
| PATCH | `/company-settings` | Update tenant-level settings and policy defaults | `company_settings:manage` |
| POST | `/attendance/clock-in` | Record a GPS clock-in event | `attendance:clock` (self) |
| POST | `/attendance/clock-out` | Record a GPS clock-out event | `attendance:clock` (self) |
| GET | `/attendance/events` | Attendance event history | `attendance:read:own` / `attendance:read:tenant` |
| GET | `/attendance/days` | Attendance daily summary | `attendance:read:own` / `attendance:read:tenant` |
| GET | `/leave/types` | List leave types | `leave_request:read:own` or `leave_type:manage` |
| POST | `/leave/types` | Create leave type | `leave_type:manage` |
| PATCH | `/leave/types/{id}` | Update leave type | `leave_type:manage` |
| GET | `/leave/balances` | Leave balances | `leave_balance:read:own` / `leave_balance:read:tenant` |
| GET | `/leave/requests` | List leave requests | `leave_request:read:own` / `:read:team` / `:read:tenant` |
| POST | `/leave/requests` | Submit leave request | `leave_request:create` (self) |
| GET | `/leave/requests/{id}` | Leave request detail | Own / Team / Tenant scoping |
| POST | `/leave/requests/{id}/approve` | Approve a PENDING request | `leave_request:decide` |
| POST | `/leave/requests/{id}/reject` | Reject a PENDING request | `leave_request:decide` |
| POST | `/leave/requests/{id}/cancel` | Cancel PENDING (self) or APPROVED (HR/Admin) | `leave_request:cancel:own` / `:cancel:admin` |
| GET | `/holidays` | List holidays | Authenticated |
| POST | `/holidays` | Create holiday | `holiday:manage` |
| DELETE | `/holidays/{id}` | Delete holiday | `holiday:manage` |
| GET | `/dashboard/summary` | HR dashboard counts | `dashboard:read:tenant` |

Explicitly **not** in MVP: `DELETE /employees/{id}` (no hard delete), attendance correction/approval endpoints, multi-level leave approval, attachments, half-day leave (D-016), Super Admin endpoints (D-005).

## 4. Request schemas

Detailed schemas are in `openapi.yaml`. Summary:

- `LoginRequest`: `email`, `password`, `company_code` (optional; required only to disambiguate a multi-tenant email).
- `RefreshRequest`: `refresh_token` (mobile; web uses the cookie).
- `ChangePasswordRequest`: `current_password`, `new_password`.
- `PasswordResetRequest` (admin): `temporary_password`, `reason` (optional). The password is never echoed back.
- `ClockRequest`: `latitude`, `longitude`, `accuracy_m`; header `Idempotency-Key` (required).
- `LeaveRequestCreate`: `leave_type_id`, `start_date`, `end_date`, `reason?`.
- `LeaveDecision`: `note?`.
- `LeaveCancel`: `reason?`.
- `CompanySettingsInput`: tenant policy defaults (`name`, `default_timezone`, schedule defaults, GPS accuracy/grace defaults, annual leave entitlement). The exact editable field set is provisional pending [[PERMISSION-MATRIX]] naming.
- `EmployeeCreate` / `EmployeeUpdate`, `EmergencyContactInput`, `DepartmentInput`, `PositionInput`, `WorkLocationInput`: **provisional** field sets pending an employee-management SRS; see the TODO list in §13.

## 5. Response schemas

- Single resources are returned as the resource object.
- Collections are returned as `{ "data": [...], "pagination": { "next_cursor": string|null, "has_more": boolean } }`.
- Errors use RFC 9457 Problem Details (`application/problem+json`) with an application `code` extension (§7).
- `LoginResponse`: `access_token`, `token_type` (`Bearer`), `expires_in`, `must_change_password`, and `refresh_token` only for mobile clients.
- Admin password reset: `204 No Content`, no body.
- `CompanySettings`: tenant-level settings and policy defaults (single resource).

## 6. Validation rules

- Reject unknown request properties (whitelist validation); never silently coerce.
- `tenant_id` is never an accepted property.
- Dates: ISO 8601 (`YYYY-MM-DD`); timestamps: RFC 3339 UTC with offset.
- UUID path/body identifiers must be well-formed UUIDs.
- `end_date >= start_date`; at least one working day; half-day requests are rejected (`LEV_HALF_DAY_UNSUPPORTED`, D-016).
- Clock coordinates within valid ranges; `accuracy_m > 0`.
- Radius: distance ≤ configured radius (boundary semantics **Open**, OQ-ATT-03). GPS accuracy is a separate quality gate and never expands the radius (D-006).
- Enum values are explicit and versioned; unknown values are rejected.

## 7. Error semantics

Error envelope (RFC 9457):

```json
{
  "type": "https://hris.example/errors/attendance/out-of-radius",
  "title": "Clock-in rejected: outside work location radius",
  "status": 422,
  "detail": "Distance 143 m exceeds the 100 m radius for the assigned work location.",
  "instance": "/api/v1/attendance/clock-in",
  "code": "ATT_OUT_OF_RADIUS",
  "trace_id": "0f4d0c1e-...",
  "errors": []
}
```

`errors[]` is used for field-level validation: `{ "field": "end_date", "code": "LEV_INVALID_RANGE", "message": "..." }`.

### 7.1 Authoritative error registry

This table is the single source of error codes. Other documents (including [[AUTHENTICATION-ARCHITECTURE]]) reference it and must not redefine codes. New codes require an update here.

| Code | HTTP | Meaning | Source |
|---|---|---|---|
| `AUTH_INVALID_CREDENTIALS` | 401 | Wrong credentials, unknown account, or ambiguous tenant without `company_code` | Auth, D-019 |
| `AUTH_UNAUTHENTICATED` | 401 | Missing or invalid access token | Auth |
| `AUTH_TOKEN_EXPIRED` | 401 | Access token expired | Auth |
| `AUTH_TOKEN_REUSED` | 401 | Refresh reuse detected; family and session revoked | D-008 |
| `AUTH_SESSION_REVOKED` | 401 | Session revoked (logout, reset, password change, admin) | D-008 |
| `AUTH_ACCOUNT_DISABLED` | 403 | User or tenant disabled | D-005 |
| `AUTH_PASSWORD_CHANGE_REQUIRED` | 403 | Forced change after admin reset | D-014 |
| `AUTH_RATE_LIMITED` | 429 | Too many authentication attempts | D-022 |
| `AUTH_PASSWORD_POLICY` | 400 | Password fails the approved policy | D-022 |
| `AUTH_FORBIDDEN` | 403 | Authenticated but lacks permission | D-005 |
| `TENANT_CONTEXT_FORBIDDEN` | 400 | Client supplied tenant context | D-009 |
| `VALIDATION_FAILED` | 422 | Schema or semantic validation | Generic |
| `NOT_FOUND` | 404 | Resource absent or outside tenant/scope | Generic |
| `CONFLICT` | 409 | State conflict | Generic |
| `ATT_EMPLOYEE_INVALID` | 422 | Inactive employee / not principal | SRS-ATT |
| `ATT_CONFIG_MISSING` | 422 | Missing location/schedule/threshold | SRS-ATT |
| `ATT_PERMISSION_DENIED` | 422 | Device location permission denied | SRS-ATT |
| `ATT_OUT_OF_RADIUS` | 422 | Outside geofence | SRS-ATT |
| `ATT_LOW_ACCURACY` | 422 | Accuracy above quality gate | SRS-ATT |
| `ATT_IMMUTABLE` | 405/409 | Attempt to modify/delete an event | SRS-ATT |
| `LEV_INVALID_RANGE` | 422 | End date before start | SRS-LEV |
| `LEV_NO_WORKING_DAY` | 422 | No working day in range | SRS-LEV |
| `LEV_HALF_DAY_UNSUPPORTED` | 422 | Half-day deferred | D-016 |
| `LEV_INSUFFICIENT_BALANCE` | 422 | Available balance too low | SRS-LEV |
| `LEV_OVERLAP` | 422 | Overlapping request | SRS-LEV |
| `LEV_NOT_APPROVER` | 403 | Not direct manager / fallback | SRS-LEV |
| `LEV_SELF_APPROVAL` | 403 | Approver is the requester | SRS-LEV |
| `LEV_INVALID_STATE` | 409 | Request not PENDING (or already decided) | SRS-LEV |
| `LEV_NOT_FOUND` | 404 | Absent or other tenant | SRS-LEV |

Notes:
- `ATT_OFFLINE` (SRS-ATT EX-ATT-06) is a **client-side** condition; an offline device cannot reach the server. The server documents it as a mobile UX state, not an HTTP response.
- `ATT_DUPLICATE` is not an error: an idempotent replay returns the original result with `Idempotent-Replayed: true`.
- `ATT_UNAUTHENTICATED` / `LEV_UNAUTHENTICATED` from the SRS are normalized to `AUTH_UNAUTHENTICATED`.
- Generic `UNAUTHENTICATED`/`FORBIDDEN` from earlier drafts are superseded by `AUTH_UNAUTHENTICATED`/`AUTH_FORBIDDEN`.

## 8. Pagination, filter, sort

- Cursor pagination on all collection endpoints: `limit` (1–100, default 20) and `cursor`.
- Response `pagination` object: `{ "next_cursor": string|null, "has_more": boolean }`.
- Sorting is deterministic (e.g. `created_at DESC, id DESC`); cursors are opaque.
- Filters are endpoint-specific (`status`, `employee_id`, `from`, `to`, `department_id`, …) and documented in `openapi.yaml`.
- Offset pagination is not used (see [[ADR-003-api-contract-conventions]]).

## 9. Idempotency and concurrency

- `POST /attendance/clock-in` and `/clock-out` require an `Idempotency-Key` header; the key is persisted in `attendance_events.idempotency_key` and unique per tenant/employee.
- Leave decisions are idempotent by state: a repeated decision on a non-PENDING request returns `LEV_INVALID_STATE` without a second balance deduction; deterministic ledger keys (`submit:`, `approve:`, `reject:`, `cancel:`, `cancel-approved:` + request id) are the final guard.
- Concurrent approvals are serialized by row locks on the leave balance (see [[DATABASE-DESIGN#8.4 Leave balance transaction and row locking]]).
- Optimistic concurrency for employee updates: **TODO** (ETag/`updated_at` precondition not yet decided).

## 10. Tenant behavior

- No endpoint accepts `tenant_id`.
- Cross-tenant identifiers return `404 NOT_FOUND` (not `403`) to avoid existence disclosure, except when a tenant-context field is explicitly supplied (`400 TENANT_CONTEXT_FORBIDDEN`).
- Tenant-scoped list endpoints never return rows from another tenant, even for Company Admin.

## 11. OpenAPI location

- `docs/03-architecture/openapi.yaml` (OpenAPI 3.1), linked from [[INDEX]] once the index is updated by the orchestrator.
- The specification is generated from NestJS DTO/controller decorators, committed, and diff-checked in CI (drift gate) per [[ADR-003-api-contract-conventions]]. The checked-in file here is the design baseline, not generated output.

## 12. Compatibility and versioning

- URI path versioning: `/api/v1`. Breaking changes require `/api/v2` or an approved deprecation window.
- Additive changes (new optional fields, new endpoints) are non-breaking but still require contract review.
- Flutter client types are generated from `openapi.yaml`.
- Contract change checklist (from the previous draft) remains: BA requirement → SA contract → BE DTO/controller/OpenAPI → web/mobile consumers → contract tests → index/docs.

## 13. Open items / TODO

| Item | Status |
|---|---|
| Employee management field set and validation (create/detail/form) | TODO — needs an employee-management SRS from BA |
| Organization (department/position) field set | TODO |
| Work-location policy fields (radius, accuracy, grace, schedule, working days, timezone) | Owned by `work_locations` columns; see [[DATABASE-DESIGN]] §4.7 |
| Company-settings editable field set | TODO — depends on final [[PERMISSION-MATRIX]] naming |
| Emergency-contact field validation | TODO |
| Whether employee creation also creates a user account in one call | TODO |
| Exact permission-name format (`resource:action:scope`) | Open (permission matrix §9) |
| Refresh-token transport contract details for mobile vs web | Open (owned by [[AUTHENTICATION-ARCHITECTURE]]) |
| Rate limiting and lockout policy | Open |
| Employee update concurrency (ETag) | TODO |

## 14. Related documents

- [[ADR-003-api-contract-conventions]]
- [[SYSTEM-ARCHITECTURE]]
- [[DATABASE-DESIGN]]
- [[SECURITY-DESIGN]]
- [[AUTHENTICATION-ARCHITECTURE]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[PERMISSION-MATRIX]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
- [[TEST-STRATEGY]]
- [[TEMPLATE-API-CONTRACT]]
