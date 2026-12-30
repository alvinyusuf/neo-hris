---
id: ARCH-API-001
type: api-contract-index
status: proposed
owner: SA
created: 2026-12-15
updated: 2026-12-30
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

- **Login:** `POST /auth/login` with `{ company_code, email, password }`. The tenant is resolved server-side from the canonical `company_code` (D-019 as amended by V4, D-049): the code is mandatory for Web, Mobile, and API, and email-only login or cross-tenant email search is prohibited. Missing code returns `400 COMPANY_CODE_REQUIRED`; malformed company code returns `400 BAD_REQUEST`; malformed email returns `422 VALIDATION_FAILED`. Unknown tenant/email or wrong password returns the generic `AUTH_INVALID_CREDENTIALS`.
- **Access token:** short-lived JWT `Bearer` in the `Authorization` header. The tenant and user identity are claims of the authenticated principal.
- **Refresh token:** rotating refresh token, hashed at rest, with reuse detection (D-008). Transport is web cookie **or** mobile body: web receives the token only as a secure `httpOnly` cookie; Flutter stores it in secure storage and sends it in the refresh request body. The rotated successor is returned in `Set-Cookie` for web and as `refresh_token` in the JSON body for mobile. Refresh tokens are never logged.
- **CSRF (web refresh/logout):** the cookie-driven endpoints require Origin/Referer validation plus a double-submit `X-CSRF-Token` header; failure is `403 AUTH_FORBIDDEN` (ADR-004 AUTH-P-08). Mobile body-token clients do not use the cookie and therefore do not send the CSRF header.
- **Password hashing:** Argon2id (D-008).
- **Password policy:** minimum 12 characters, passphrases allowed, no mandatory composition, rate limiting, no periodic expiry (D-022).
- **Admin reset:** the administrator supplies a temporary password; the server validates policy, stores only the Argon2id hash, revokes all sessions, sets `must_change_password = true`, and returns `204` with no body. The password is never returned or logged (D-014, D-017).
- **Authorization:** permission-based checks (`<resource>:<action>[:<scope>]`) enforced by route guards plus service-level object scoping ([[PERMISSION-MATRIX]] §7). Manager scope is direct reports only; HR Admin is tenant-wide; Company Admin is company-level administrative (D-015).
- **Tenant:** always derived from the principal. Any client-supplied `tenant_id` (body, query, or header) is rejected with `400 TENANT_CONTEXT_FORBIDDEN` (D-009). A cross-tenant resource identifier returns `404`.
- **Inactive account:** after the password verifies, a disabled user/tenant returns `403 AUTH_ACCOUNT_DISABLED`; invalid credentials return the generic `401 AUTH_INVALID_CREDENTIALS`; rate-limited attempts return `429 AUTH_RATE_LIMITED` (ADR-004 AUTH-P-11/12).

## 3. Endpoints

Legend: permission names follow [[PERMISSION-MATRIX]] (proposed naming). "Self/Team/Tenant" is object scoping enforced in the service layer.

| Method | Path | Purpose | Permission |
|---|---|---|---|
| POST | `/auth/login` | Authenticate and issue access + refresh token | Public |
| POST | `/auth/refresh` | Rotate or recover the immediate refresh successor and issue a new access token | Refresh token required |
| POST | `/auth/logout` | Revoke the current session | Authenticated |
| GET | `/auth/me` | Current principal, role, and permissions | Authenticated |
| POST | `/auth/change-password` | Change own password (forced after admin reset) | Authenticated |
| POST | `/users/{userId}/password-reset` | Admin sets a temporary password; 204, never returned | `user:manage` |
| GET | `/employees` | List employees (cursor; filters `search`, `department_id`, `status`) | `employee:manage` (tenant-wide) / `employee:read:own` (self, including Manager under D-058). Filters and pagination apply within the principal's tenant and own record. `employee:read:team` applies to direct-report detail. |
| POST | `/employees` | Create employee (and optionally an account) | `employee:manage` |
| GET | `/employees/{id}` | Employee detail | `employee:manage` / `employee:read:team` (direct report) / `employee:read:own` (self, ESS) |
| PATCH | `/employees/{id}` | Update employee / status (deactivate) | `employee:manage` |
| POST | `/employees/{id}/account` | Provision an Employee login account for an existing employee | `user:provision` |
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
| GET | `/work-locations` | List work locations (read-only reference) | `work_location:manage` **or** `attendance_config:manage` **or** `employee:manage` |
| POST | `/work-locations` | Create work-location identity (name, coordinates, timezone); policy fields start from tenant defaults | `work_location:manage` |
| GET | `/work-locations/{id}` | Work location detail (read-only reference) | `work_location:manage` **or** `attendance_config:manage` **or** `employee:manage` |
| PATCH | `/work-locations/{id}` | Update identity only: name, coordinates, IANA timezone, active flag | `work_location:manage` |
| PATCH | `/work-locations/{id}/attendance-policy` | Update attendance policy: radius, accuracy threshold, grace, schedule start/end, working days | `attendance_config:manage` |
| GET | `/company-settings` | Read tenant profile and policy defaults | `company_settings:manage` |
| PATCH | `/company-settings` | Update tenant profile and policy defaults | `company_settings:manage` |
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

For attendance events and daily summaries, `include_employee=true` optionally adds
`employee: { full_name, employee_no }` for each row when the principal has both
`attendance_event:read:tenant` and `employee:manage`. This projection uses employee
references from the same tenant and returned page. The field is `null` when an
authorized reference is unavailable and omitted unless requested and authorized.
Filters, sorting, cursors, GPS field visibility, and clock responses are unchanged.

Explicitly **not** in MVP: `DELETE /employees/{id}` (no hard delete), attendance correction/approval endpoints, multi-level leave approval, attachments, half-day leave (D-016), Super Admin endpoints (D-005).

**Employee account provisioning (D-029).** `POST /employees/{id}/account` requires `user:provision` and is tenant-scoped. HR Admin may use it to create an Employee login account for an existing employee; the account is linked through `users.employee_id` (the authoritative link). The endpoint assigns the `EMPLOYEE` role only: a request for any other role returns `403 AUTH_FORBIDDEN`. The temporary password is admin-supplied, policy-validated, stored only as an Argon2id hash, never returned or logged, and `must_change_password` is set. The action is audited as `user.provisioned` (actor, tenant, target employee/user, role; never the password). HR Admin does **not** receive `user:manage`; Company Admin retains full user and role management. The path mirrors `/employees/{id}/emergency-contacts`, keeping the employee as the parent resource; it is singular because an employee has at most one account.

Work-location permission split (M-07, final): identity writes (including `is_active`) use `work_location:manage`; attendance-policy writes use `attendance_config:manage`; reads accept `work_location:manage`, `attendance_config:manage`, or `employee:manage` (read-only reference), always tenant-scoped. Employee only sees their assigned location through ESS; Manager has no list access. `POST /work-locations` uses `work_location:manage`, with policy fields initialized from tenant defaults. The two write permissions are **never merged**. [[PERMISSION-MATRIX]] is BA-owned; BA will align it to this rule (SA does not edit it).

Company settings (M-16): `GET`/`PATCH /company-settings` are the API behind the web Pengaturan screen and require `company_settings:manage` (Company Admin in the MVP matrix). They cover the tenant profile and policy defaults; per-work-location values override those defaults.

## 4. Request schemas

Detailed schemas are in `openapi.yaml`. Summary:

- `LoginRequest`: `company_code`, `email`, `password` (all required; `company_code` is the canonical tenant identifier).
- `RefreshRequest`: `refresh_token` (mobile; web uses the cookie). The `X-CSRF-Token` header is required when the refresh cookie is used (web refresh/logout).
- `ChangePasswordRequest`: `current_password`, `new_password`.
- `PasswordResetRequest` (admin): `temporary_password`, `reason` (optional). The password is never echoed back.
- `ClockRequest`: `latitude`, `longitude`, `accuracy_m`; header `Idempotency-Key` (required).
- `LeaveRequestCreate`: `leave_type_id`, `start_date`, `end_date`, `reason?`.
- `LeaveDecision`: `note?`.
- `LeaveCancel`: `reason?`.
- `CompanySettingsInput`: tenant profile and policy defaults (`name`, `default_timezone`, `default_work_start_time`, `default_work_end_time`, `default_working_days`, `default_late_grace_minutes`, `default_gps_accuracy_threshold_m`, `default_gps_radius_m`, `annual_leave_entitlement_days`). Editable fields mirror the `CompanySettings` response; `slug` is read-only.
- `WorkLocationCreateInput` (M-07): `name`, `latitude`, `longitude`, `timezone` (IANA), all required; used by `POST /work-locations`.
- `WorkLocationUpdateInput` (M-07): the same identity fields, all optional (`minProperties: 1`), plus `is_active`; used by `PATCH /work-locations/{id}` (`work_location:manage`).
- `AttendancePolicyInput` (M-07): `gps_radius_m`, `gps_accuracy_threshold_m`, `late_grace_minutes`, `work_start_time`, `work_end_time`, `working_days`. Used only by `PATCH /work-locations/{id}/attendance-policy`.
- `EmployeeCreateInput`: `employee_no`, `full_name`, `join_date` (required); `status` (optional, schema `EmployeeCreateStatus`, defaults to `ACTIVE`; explicit creation only in `ACTIVE`/`PROBATION`/`CONTRACT`; the full `EmployeeStatus` is used for responses and updates); `email`, `phone`, `birth_date`, `address`, `department_id`, `position_id`, `work_location_id`, `manager_id` (optional). `user_id` is **not** accepted.
- `EmployeeUpdateInput`: every field above except `employee_no` (immutable business identifier) and `user_id` (derived), all optional (`minProperties: 1`), including `status`; deactivation sets `RESIGNED` or `INACTIVE`.
- `EmployeeAccountProvisionInput` (D-029): `email`, `temporary_password` (required; write-only, policy-validated, never returned/logged), `role` (optional, default `EMPLOYEE`; only `EMPLOYEE` is accepted from a `user:provision` holder, otherwise `403`).
- `EmergencyContactInput`, `DepartmentInput`, `PositionInput`: **provisional** field sets pending an employee-management SRS; see the TODO list in §13.

## 5. Response schemas

- Single resources are returned as the resource object.
- Collections are returned as `{ "data": [...], "pagination": { "next_cursor": string|null, "has_more": boolean } }`.
- Errors use RFC 9457 Problem Details (`application/problem+json`) with an application `code` extension (§7).
- `LoginResponse`: `access_token`, `token_type` (`Bearer`), `expires_in`, `must_change_password`, and `refresh_token` only for mobile clients.
- `TokenResponse` (refresh): `access_token`, `token_type`, `expires_in`, and `refresh_token` only for mobile clients; web clients receive the rotated token in `Set-Cookie`. The token is never logged.
- **AUTH-P-10 (D-057):** An eligible retry inside grace returns the committed immediate successor with its existing expiry. An unrecoverable legacy successor or confirmed integrity mismatch uses `401 AUTH_SESSION_REVOKED` and requires reauthentication for that family. Key unavailability follows the 503 contract in §7.
- Admin password reset: `204 No Content`, no body.
- `WorkLocation`: identity fields plus the effective attendance-policy fields (radius, accuracy threshold, grace, schedule start/end, working days, timezone). Policy fields are read-only here and change only through `PATCH /work-locations/{id}/attendance-policy`.
- `CompanySettings`: tenant profile and policy defaults (single resource).
- `Employee`: canonical EMP fields. `user_id` is **read-only and derived** from `users.employee_id`; `deactivated_at` is server-managed; `tenant_id` is never returned (it comes from the principal).
- `EmployeeAccount` (D-029): `user_id`, `employee_id`, `email`, `role`, `status`, `must_change_password`, `created_at`. It never contains a password or password hash.

### Dashboard summary

`GET /dashboard/summary` returns four nonnegative integers for the authenticated
principal's tenant. Company Admin and HR Admin have `dashboard:read:tenant`.
Manager and Employee receive `403`. A client-supplied tenant selector receives
`400 TENANT_CONTEXT_FORBIDDEN`.

| Field | Definition |
|---|---|
| `employee_count` | Employees in `ACTIVE`, `PROBATION`, or `CONTRACT` status. |
| `present_today` | Distinct employees whose persisted daily attendance row for the dashboard date contains a first clock-in. An OUT-only row contributes zero. |
| `late_today` | The subset of present employees with `is_late = true` on the same persisted daily row. |
| `pending_leave_requests` | Leave requests currently in `PENDING` status across the tenant, independent of the request date range. |

The dashboard date is the server's current calendar date in the tenant default
timezone, with UTC fallback. ATT matches that date to the stored `work_date`.
Work-location timezone resolution for writing attendance days follows D-055.
At a timezone boundary a location's projected work date may differ from the
tenant dashboard date. Attendance and leave counts are independent of the
current employee status filter used for headcount. See [[HRIS-MVP-demo]].

## 6. Validation rules

- Reject unknown request properties (whitelist validation); never silently coerce.
- `tenant_id` is never an accepted property.
- Dates: ISO 8601 (`YYYY-MM-DD`); timestamps: RFC 3339 UTC with offset.
- UUID path/body identifiers must be well-formed UUIDs.
- `end_date >= start_date`; at least one working day; half-day requests are rejected (`LEV_HALF_DAY_UNSUPPORTED`, D-016).
- Clock coordinates within valid ranges; `accuracy_m > 0`.
- Work-location identity: latitude ∈ [-90, 90], longitude ∈ [-180, 180], `timezone` is a valid IANA zone.
- Attendance policy: `gps_radius_m > 0`, `gps_accuracy_threshold_m > 0`, `late_grace_minutes ≥ 0`, working days are ISO weekday numbers 1–7, and schedule times are `HH:mm`.
- Radius: distance ≤ configured radius (boundary semantics **Open**, OQ-ATT-03). GPS accuracy is a separate quality gate and never expands the radius (D-006).
- Enum values are explicit and versioned; unknown values are rejected.
- Employee: `employee_no` non-empty and unique per tenant; `full_name` non-empty; `join_date` a valid date; `email` a valid address when present; `birth_date` a valid date not in the future; `status` one of `ACTIVE`, `PROBATION`, `CONTRACT`, `RESIGNED`, `INACTIVE`, defaulting to `ACTIVE` when omitted at create; explicit creation status limited to `ACTIVE`/`PROBATION`/`CONTRACT`; `manager_id ≠ id` and must not create a cycle; referenced department/position/work location/manager must exist in the same tenant. `employee_no` and `user_id` are not accepted by PATCH, and `user_id` is not accepted by create. Semantic validation failures return `422` (`VALIDATION_FAILED` or an EMP-specific code) with field errors; malformed input returns `400`.
- Employee account provisioning (D-029): `email` must be a valid address unique per tenant in `users`; `temporary_password` must satisfy D-022; `role` must be `EMPLOYEE` for a `user:provision` holder (any other value is `403 AUTH_FORBIDDEN`, not a schema error); the target employee must exist in the principal's tenant and must not already have an account (`409 EMP_USER_ALREADY_LINKED`).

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
| `AUTH_INVALID_CREDENTIALS` | 401 | Wrong credentials, unknown account, or unknown `company_code` | Auth, D-019 |
| `AUTH_UNAUTHENTICATED` | 401 | Missing or invalid access token | Auth |
| `AUTH_TOKEN_EXPIRED` | 401 | Access token expired | Auth |
| `AUTH_TOKEN_REUSED` | 401 | Refresh reuse detected; family and session revoked | D-008 |
| `AUTH_REFRESH_UNAVAILABLE` | 503 | An eligible grace retry cannot recover its successor because its recorded key is temporarily unavailable. No refresh or access credentials, cookie mutation, rotation, or revocation. Web and mobile preserve existing credentials and avoid immediate automatic retry. | D-057 |
| `AUTH_SESSION_REVOKED` | 401 | Session revoked (logout, admin reset, other-family password change, absolute session expiry, admin) | D-008, D-034 |
| `AUTH_ACCOUNT_DISABLED` | 403 | User or tenant disabled | D-005 |
| `AUTH_PASSWORD_CHANGE_REQUIRED` | 403 | Forced change after admin reset | D-014 |
| `AUTH_RATE_LIMITED` | 429 | Too many authentication attempts | D-022 |
| `AUTH_PASSWORD_POLICY` | 400 | Password fails the approved policy | D-022 |
| `COMPANY_CODE_REQUIRED` | 400 | Missing `company_code` on login or forgot-password | D-049 |
| `AUTH_ATTEMPT_IN_PROGRESS` | 409 | A duplicate active authentication attempt exists | D-052 |
| `AUTH_FORBIDDEN` | 403 | Authenticated but lacks permission | D-005 |
| `TENANT_CONTEXT_FORBIDDEN` | 400 | Client supplied tenant context | D-009 |
| `VALIDATION_FAILED` | 422 | Schema or semantic validation | Generic |
| `BAD_REQUEST` | 400 | Malformed request: invalid JSON, wrong type, unknown property | Generic |
| `NOT_FOUND` | 404 | Resource absent or outside tenant/scope | Generic |
| `CONFLICT` | 409 | State conflict | Generic |
| `EMP_DUPLICATE_EMPLOYEE_NO` | 409 | `employee_no` already exists in the tenant | EMP contract |
| `EMP_DUPLICATE_EMAIL` | 409 | Work email already exists in the tenant (non-null) | EMP contract |
| `EMP_INVALID_STATUS_TRANSITION` | 409 | Status transition not allowed (transition matrix open, EMP-OQ-01) | EMP contract |
| `EMP_MANAGER_SELF` | 422 | `manager_id` equals the employee id | EMP contract |
| `EMP_MANAGER_CYCLE` | 422 | Manager assignment would create a reporting cycle | EMP contract |
| `EMP_USER_ALREADY_LINKED` | 409 | Account is already linked to another employee (account-provisioning path; not an employee input field) | EMP contract |
| `EMP_INVALID_REFERENCE` | 422 | Referenced department/position/work location/manager is absent, cross-tenant, or inactive | EMP contract |
| `USER_DUPLICATE_EMAIL` | 409 | Login email already exists in the tenant | D-029 |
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
- **D-034 password-change scope (final):** a successful self-service password change revokes all other active session families and preserves the current authenticated family; other devices receive `401 AUTH_SESSION_REVOKED`. Admin reset remains all-sessions.
- **Absolute session expiry code:** absolute-cap refusal uses the registered `401 AUTH_SESSION_REVOKED`. `AUTH_SESSION_EXPIRED` is not a registry code and must not be introduced.
- **AMB-02 password-policy mapping (final):** `AUTH_PASSWORD_POLICY` is always `400` for password-policy violations (too short, weak, same as the old password, and similar). `422 VALIDATION_FAILED` is only for non-policy request validation (missing/unknown fields, wrong type, confirmation mismatch). `AUTH_PASSWORD_POLICY` must not appear in a `422` response description for change-password, password-reset, or account provisioning (D-022 policy unchanged).
- **Validation status convention (standardized 2026-12-18):** `422 VALIDATION_FAILED` (or an EMP-specific `422` code such as `EMP_MANAGER_SELF`) for semantic field validation, with field-level detail in `errors[]`; `400` for malformed input (bad JSON, invalid UUID syntax, unknown/whitelisted property) or `TENANT_CONTEXT_FORBIDDEN`; `409` for duplicates and state conflicts (`EMP_DUPLICATE_*`, `EMP_INVALID_STATUS_TRANSITION`, `EMP_USER_ALREADY_LINKED`). A cross-tenant identifier in the path remains `404`; a cross-tenant reference field in a body is `422 EMP_INVALID_REFERENCE` (see §10).

## 8. Pagination, filter, sort

- Cursor pagination on all collection endpoints: `limit` (1–100, default 20) and `cursor`.
- Response `pagination` object: `{ "next_cursor": string|null, "has_more": boolean }`.
- Sorting is deterministic (e.g. `created_at DESC, id DESC`); cursors are opaque.
- Filters are endpoint-specific (`status`, `employee_id`, `from`, `to`, `department_id`, `search`, …) and documented in `openapi.yaml`. `/employees` supports `search` (employee_no or full_name), `department_id`, and `status`; default page size is 20 and maximum is 100.
- Offset pagination is not used (see [[ADR-003-api-contract-conventions]]).

## 9. Idempotency and concurrency

- `POST /attendance/clock-in` and `/clock-out` require an `Idempotency-Key` header; the key is persisted in `attendance_events.idempotency_key` and unique per tenant/employee.
- Leave decisions are idempotent by state: a repeated decision on a non-PENDING request returns `LEV_INVALID_STATE` without a second balance deduction; deterministic ledger keys (`submit:`, `approve:`, `reject:`, `cancel:`, `cancel-approved:` + request id) are the final guard.
- Concurrent approvals are serialized by row locks on the leave balance (see [[DATABASE-DESIGN#8.4 Leave balance transaction and row locking]]).
- Optimistic concurrency for employee updates: **TODO** (ETag/`updated_at` precondition not yet decided).

## 10. Tenant behavior

- No endpoint accepts `tenant_id`.
- Cross-tenant identifiers in the **path** return `404 NOT_FOUND` (not `403`) to avoid existence disclosure, except when a tenant-context field is explicitly supplied (`400 TENANT_CONTEXT_FORBIDDEN`). A cross-tenant reference **inside a request body** (for example `department_id`, `manager_id`, `position_id`, or `work_location_id`) is a validation failure: `422 EMP_INVALID_REFERENCE` on employee endpoints, without disclosing whether the referenced row exists.
- Tenant-scoped list endpoints never return rows from another tenant, even for Company Admin.
- Every endpoint requires two-tenant negative coverage (read/update/delete/approve): a cross-tenant identifier returns `404`, and a client-supplied tenant field returns `400 TENANT_CONTEXT_FORBIDDEN` ([[TENANT-ISOLATION-ARCHITECTURE]] §8.5).

## 11. OpenAPI location

- `docs/03-architecture/openapi.yaml` (OpenAPI 3.1), linked from [[INDEX]] once the index is updated by the orchestrator.
- The specification is generated from NestJS DTO/controller decorators, committed, and diff-checked in CI (drift gate) per [[ADR-003-api-contract-conventions]]. The checked-in file here is the design baseline, not generated output.

## 12. Compatibility and versioning

- URI path versioning: `/api/v1`. Breaking changes require `/api/v2` or an approved deprecation window.
- Additive changes (new optional fields, new endpoints) are non-breaking but still require contract review.
- Flutter client types are generated from `openapi.yaml`.
- Contract change checklist (from the previous draft) remains: BA requirement → SA contract → BE DTO/controller/OpenAPI → web/mobile consumers → contract tests → index/docs.

## 13. EMP identity acceptance criteria

Canonical EMP contract, 2026-12-18. These are design-level acceptance criteria; none has been executed (no application source exists).

| ID | Criterion |
|---|---|
| AC-EMP-API-001 | `POST /employees` with `employee_no`, `full_name`, and `join_date` creates an employee in the principal's tenant and returns `201` with the `Employee` representation. A client-supplied `tenant_id` is rejected with `400 TENANT_CONTEXT_FORBIDDEN`. |
| AC-EMP-API-002 | Creating a second employee with the same `employee_no` in one tenant returns `409 EMP_DUPLICATE_EMPLOYEE_NO`; the same `employee_no` in another tenant is allowed. |
| AC-EMP-API-003 | Creating an employee with an existing non-null work email in the same tenant returns `409 EMP_DUPLICATE_EMAIL`; multiple `NULL` emails are allowed; the same email in another tenant is allowed. |
| AC-EMP-API-004 | Creating an employee with an explicit `status` of `RESIGNED` or `INACTIVE` returns `422 VALIDATION_FAILED`; only `ACTIVE`, `PROBATION`, and `CONTRACT` are valid at creation. Omitting `status` stores `ACTIVE`. |
| AC-EMP-API-005 | Missing required fields, an invalid email/date, an unknown status, or a cross-tenant/inactive reference returns `422` (`VALIDATION_FAILED` or `EMP_INVALID_REFERENCE` for references) with field-level `errors[]`; malformed input (bad UUID syntax, unknown property) returns `400`; no row is written. |
| AC-EMP-API-006 | `GET /employees` returns `{ data, pagination: { next_cursor, has_more } }`, defaults to 20 items, caps at 100, and honors `search`, `department_id`, and `status`; cursors are opaque and stable under inserts. |
| AC-EMP-API-007 | `GET /employees/{id}` returns `200` for a same-tenant employee and `404 NOT_FOUND` for a cross-tenant or unknown id (existence is not disclosed). |
| AC-EMP-API-008 | `PATCH /employees/{id}` updates allowed fields; changing `status` to `RESIGNED`/`INACTIVE` sets `deactivated_at` in the same transaction and preserves history; a disallowed transition returns `409 EMP_INVALID_STATUS_TRANSITION`. Per D-030, the full transition/rehire matrix is deferred outside Slice 1 (EMP-OQ-01). |
| AC-EMP-API-009 | `PATCH` with `manager_id = id` returns `422 EMP_MANAGER_SELF`; a manager assignment that would create a cycle returns `422 EMP_MANAGER_CYCLE`; a manager/department/position/work-location id from another tenant in the body returns `422 EMP_INVALID_REFERENCE`. |
| AC-EMP-API-010 | No `DELETE /employees/{id}` route exists (no hard delete); the OpenAPI document contains no employee delete operation. |
| AC-EMP-API-011 | An unauthenticated request returns `401 AUTH_UNAUTHENTICATED`; an authenticated principal without `employee:manage` or `employee:read:own` on the list, or without `employee:manage`, `employee:read:team`, or `employee:read:own` on detail, returns `403 AUTH_FORBIDDEN`. |
| AC-EMP-API-012 | On detail, `employee:read:team` sees only direct reports (`target.manager_id = principal.employee_id`); `employee:read:own` reads only self through ESS; `employee:manage` reads/writes tenant-wide. Under D-058, `GET /employees` applies Manager self-list scope through `employee:read:own`. Filters and pagination intersect with the tenant and the linked employee ID. A Manager without a linked employee receives an empty page. `employee:read:team` grants only detail scope. Tenant scope always comes from the principal. |
| AC-EMP-API-013 | `Employee` responses expose `user_id` as read-only, derived from `users.employee_id`; `user_id` is rejected by create and update (unknown property, `400`). The `users (tenant_id, employee_id)` partial unique prevents a second account for one employee. |
| AC-EMP-API-014 | `PATCH` does not accept `employee_no` (whitelisted properties); attempting to change it returns `400` (unknown/immutable property). |
| AC-EMP-API-015 | `POST /employees/{id}/account` with `user:provision` creates an Employee login account linked via `users.employee_id`, returns `201` with `EmployeeAccount` (no password/hash), sets `must_change_password`, and audits `user.provisioned` without the password. |
| AC-EMP-API-016 | A `user:provision` holder requesting `role` other than `EMPLOYEE` receives `403 AUTH_FORBIDDEN` and no account is created; HR Admin never gains `user:manage`. |
| AC-EMP-API-017 | Provisioning for an unknown or cross-tenant employee id returns `404 NOT_FOUND`; provisioning when the employee already has an account returns `409 EMP_USER_ALREADY_LINKED`; a duplicate tenant login email returns `409 USER_DUPLICATE_EMAIL`. |
| AC-EMP-API-018 | Only a keyed HMAC-SHA-256 `ip_hash` is persisted for the provisioning request (audit and session); no raw IP appears in the database, logs, or response. |

## 14. Open items / TODO

| Item | Status |
|---|---|
| Employee management field set and validation (create/detail/form) | Resolved for the data/API contract (2026-12-18): canonical EMP identity contract, §4 and §13. Business transition rules remain BA-owned (EMP-OQ-01). |
| Employee status transition matrix | Open — BA business rule (EMP-OQ-01); `EMP_INVALID_STATUS_TRANSITION` is defined but the matrix is not invented |
| Dual account link `employees.user_id` vs `users.employee_id` | Resolved 2026-12-18 (EMP-OQ-02): `users.employee_id` is authoritative; `user_id` is derived read-only in responses |
| EMP validation HTTP status (`400` canonical vs global `422`) | Resolved 2026-12-18: semantic field validation `422`, malformed input/`TENANT_CONTEXT_FORBIDDEN` `400`, duplicates/state conflicts `409` |
| Manager direct-report employee read vs [[PERMISSION-MATRIX]] | Detail read uses `employee:read:team` for direct reports and self-list uses `employee:read:own` (D-031/D-058). |
| OQ-EMP-12 Manager list access | **Resolved by D-058** for self-list under `employee:read:own`. Direct-report listing remains deferred. |
| EMP error-code names vs [[SRS-EMPLOYEE]] | Resolved 2026-12-18: SRS uses the registry names (`EMP_DUPLICATE_EMPLOYEE_NO`, `VALIDATION_FAILED`, `BAD_REQUEST`, `EMP_INVALID_STATUS_TRANSITION`). |
| `status` requiredness at create | Flagged — [[SRS-EMPLOYEE]] marks `status` required; this contract makes it optional with a server default of `ACTIVE`. Reconcile with BA. |
| Organization (department/position) field set | TODO |
| Work-location field ownership | Resolved (M-07): identity (including `is_active`) via `PATCH /work-locations/{id}` (`work_location:manage`); policy via `PATCH /work-locations/{id}/attendance-policy` (`attendance_config:manage`); reads accept `work_location:manage`, `attendance_config:manage`, or `employee:manage`. See [[DATABASE-DESIGN]] §4.7. |
| Company-settings editable field set | Partially resolved (M-16): endpoint and `company_settings:manage` published; fields mirror `CompanySettings`; permission naming remains proposed in [[PERMISSION-MATRIX]] |
| Emergency-contact field validation | TODO |
| Whether employee creation also creates a user account in one call | Resolved (D-029): account provisioning is a separate `POST /employees/{id}/account` under `user:provision`; `POST /employees` does not create an account. |
| D-030 Slice 1 employee lifecycle | Deferred: status-transition and rehire endpoints/rules are outside Slice 1 (EMP-OQ-01). Only basic employee creation and profile management (including documented deactivation) are contracted. |
| `user:provision` in [[PERMISSION-MATRIX]] | Flagged — D-029 grants HR Admin provisioning of Employee accounts only; the BA-owned matrix must add `user:provision` without granting `user:manage`. |
| Exact permission-name format (`resource:action:scope`) | Open (permission matrix §9) |
| Refresh-token transport contract details for mobile vs web | Resolved: web cookie vs mobile body; the rotated successor is returned in `Set-Cookie` or in the body respectively ([[AUTHENTICATION-ARCHITECTURE]] §4.4) |
| Rate limiting and lockout policy | Defaulted in [[ADR-004-sys-security-parameters]] AUTH-P-11; thresholds configurable |
| Employee update concurrency (ETag) | TODO |

## 15. Related documents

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

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-24 | Documented optional name and NIP projection for authorized attendance list readers. | be |
| 2026-12-18 | M-07: split work-location identity (`work_location:manage`) from attendance policy (`attendance_config:manage`), with reads accepting either; M-16: published company-settings GET/PATCH under `company_settings:manage`. Added identity/policy schemas and validation; noted the BA-owned matrix dependency. | SA |
| 2026-12-18 | Final-review fixes: documented mobile refresh rotation in the response (H-1); finalized work-location reads to `work_location:manage`/`attendance_config:manage`/`employee:manage` (M-1) and `POST` to `work_location:manage` (M-2); published `is_active` under identity update and split create/update schemas (M-5, L-8); modeled the CSRF header (L-7). | SA |
| 2026-12-18 | Finalized the EMP identity data/API contract: employee endpoint scoping (tenant/manager/self), `search`/`department_id`/`status` filters, `EmployeeCreateInput`/`EmployeeUpdateInput`, the `EMP_*` error codes, and AC-EMP-API-001..014. Flagged the canonical `400` validation status against the global `422` convention and left transition rules and the dual account link open. | SA |
| 2026-12-18 | EMP follow-up: EMP-OQ-02 resolved to `users.employee_id` (API `user_id` read-only), validation status standardized (`422` semantic, `400` malformed/tenant, `409` duplicate/state), creation `status` defaulted to `ACTIVE` with the three allowed explicit values, and manager reads aligned to `employee:read:team`/`employee:read:own`. | SA |
| 2026-12-18 | Final SYS/EMP review fixes: AC-EMP-API-009 now uses `422` for manager/self/cycle/reference errors and documents body-reference `422 EMP_INVALID_REFERENCE` vs path-resource `404`; added `403 AUTH_ACCOUNT_DISABLED` and schema-backed `429 AUTH_RATE_LIMITED` to login; introduced `EmployeeCreateStatus`; removed manager list access (`employee:read:team`) pending OQ-EMP-12. | SA |
| 2026-12-18 | Recorded D-029 to D-033: added `POST /employees/{id}/account` under `user:provision` (Employee role only, HR Admin without `user:manage`, audited), documented `EmployeeAccountProvisionInput`/`EmployeeAccount` and AC-EMP-API-015..018; deferred lifecycle transitions (D-030); kept Manager visibility detail-only (D-031, OQ-EMP-12); noted the approved ADR-004 baseline (D-032); documented the keyed `ip_hash` with no raw IP persistence (D-033). | SA |
| 2026-12-18 | D-034 finalized: self-service password change revokes other session families but preserves the current one; admin reset remains all-sessions. Confirmed `AUTH_SESSION_REVOKED` as the canonical code for absolute expiry (no `AUTH_SESSION_EXPIRED`). | SA |
| 2026-12-18 | Contract reconciliation: AMB-02 finalized (`AUTH_PASSWORD_POLICY` = `400`; `422 VALIDATION_FAILED` only for non-policy validation) and AMB-04 finalized (`sid` = refresh-token family id, chained by `replaced_by_session_id`). | SA |
| 2026-12-20 | D-049: login contract aligned to mandatory canonical `company_code` for Web/Mobile/API (`LoginRequest` required), registered `COMPANY_CODE_REQUIRED` (400), and removed the ambiguity-without-code meaning from `AUTH_INVALID_CREDENTIALS`. OpenAPI aligned; `AUTH_ATTEMPT_IN_PROGRESS` remains unregistered (M5). | orchestrator |
| 2026-12-29 | Registered AUTH_REFRESH_UNAVAILABLE under D-057 and clarified Manager self-list scope under D-058. | SA |
| 2026-12-29 | Defined the four tenant dashboard aggregates and the dashboard date boundary. | BE |
| 2026-12-30 | Documented the dashboard's rejection of client-supplied tenant context. | orchestrator |
