---
id: ARCH-FE-001
type: system-design
status: draft
owner: FE
created: 2026-12-17
updated: 2026-12-30
tags: [hris, frontend, nextjs, architecture, web]
---

# System Design — Web Frontend (Next.js)

> Engineering documentation (English) per D-013. This document defines the web frontend architecture only. The Flutter ESS app is owned by the `mobile-engineer` and is not described here (D-010).

## 1. Context and scope

### 1.1 Purpose

Define how the Neora **web** application is structured, how it authenticates against the backend, how it fetches and mutates data, how it presents the MVP screens, and how it is tested. It is a design document, not implementation evidence.

### 1.2 In scope (web)

- Authentication entry point and the single authenticated application shell.
- Web screens for **Company Admin, HR Admin, Manager**, and the web surfaces listed in [[HRIS-MVP-demo]] §5 (including Cuti submission and approval).
- Data fetching, form handling, error presentation, and navigation.
- Frontend testing approach for the web.

### 1.3 Out of scope

- Flutter/ESS mobile screens, mobile GPS clock-in/out, mobile secure token storage (D-010, [[HRIS-basic-knowledge#11. Aplikasi Mobile (ESS)]]).
- Employee self-service surfaces that [[HRIS-MVP-demo]] §5 does not list for web (own attendance history, own leave balance and request status, profile). These are Flutter-owned and deferred on web (L-07).
- Backend business rules, authorization decisions, and tenant resolution (backend is authoritative; see [[SYSTEM-ARCHITECTURE]], [[SECURITY-DESIGN]]).
- API endpoint definitions, DTO fields, the error-code registry, and status enums (owned by SA in [[API-CONTRACT]] / OpenAPI). This document only maps screens to published contracts; unpublished fields stay **TODO** and are not invented here.
- Payroll and HR Administration (outside MVP).

### 1.4 MVP boundary

The web app serves the seven-step demo journey in [[HRIS-MVP-demo]] §2 where the actor is on web: HR Admin creates employee+account (step 1), HR Admin sees attendance (step 3), Manager approves leave (step 5), HR Admin sees dashboard (step 7). Employee steps 2, 4, 6 are mobile ESS. Web pages follow [[HRIS-MVP-demo]] §5 exactly: Login, Dashboard, Karyawan, Organisasi, Kehadiran, Cuti (pengajuan dan approval), Pengaturan.

Employee self-service surfaces belong to the Flutter app (D-010). On web, own attendance history, own leave balance/status, and profile are **deferred** (L-07); the web does not duplicate the ESS app. The Cuti submission surface that MVP §5 lists for web is kept minimal and is pending PM clarification of its exact split from the mobile ESS form (OQ-FE-10). Manager web attendance views are not MVP: the Manager only has self-service attendance, and team attendance is deferred ([[SRS-ATTENDANCE]] §3, OQ-FE-07).

### 1.5 Roles

MVP roles are Company Admin, HR Admin, Manager, Employee (D-005). Super Admin is deferred and must not appear in MVP navigation. Authorization is permission-based, not role-name-based (D-005, [[PERMISSION-MATRIX]]).

## 2. Requirements and constraints

### 2.1 Stack constraints

- Next.js (App Router) + TypeScript ([[SYSTEM-ARCHITECTURE]] §2, [[HRIS-basic-knowledge#9. Tech Stack]]).
- Shared TypeScript types/validation with the backend via `packages/shared` ([[HRIS-basic-knowledge#9. Tech Stack]]). Flutter does not share this code.
- API is the NestJS backend over HTTPS; the browser never talks to the database directly.
- No new framework, state library, or paid service without founder approval ([[AGENTS]] change control).

### 2.2 Approved decisions applied

| Decision | How the frontend applies it |
|---|---|
| D-005 | Permission-based UI checks; four MVP roles; no Super Admin in nav. |
| D-008 | Web uses httpOnly Secure cookie for the refresh token; short-lived access token held in memory; rotation/reuse handled by backend. |
| D-009 | The web never sets or sends client-chosen tenant context; tenant is implied by the authenticated principal. |
| D-010 | This document is web-only; mobile is separate. |
| D-011 | Local dev via Docker Compose; hosted demo target; HTTPS required (also for cookie `Secure`). |
| D-013 | Engineering documentation in English. |
| D-014 | Admin-assisted reset issues a temporary password; web must force a password change at next login. |
| D-015 | Manager UI scopes to direct reports only; Company Admin gets company-level administration. |
| D-017 | Reset UI: the admin supplies the temporary password and reason; the server returns 204; the UI never generates, displays, or logs a password; sessions are revoked and change is forced at next login. |
| D-019 | Login form is email + password + optional company code (required by hosted deployments when the email matches several tenants); credential errors are generic and never disclose tenant existence. |
| D-022 | Password-policy UX: minimum 12 characters, passphrases encouraged, no composition hints, no expiry messaging. |
| D-018, D-024 | Leave balances are server-authoritative: pending reservations and cancellation adjustments are rendered from API results, never recomputed in the browser. |
| D-023 | Do not display precise coordinates or raw location data; show only derived attendance facts the API returns. |
| D-029 | HR Admin with `user:provision` may provision an Employee login account for an existing employee, Employee role only; Company Admin keeps full user management. The provisioning UI is permission-gated, tenant-scoped, and its action is audited. |
| D-030 | Status/rehire UI stays at basic profile management. Complex transitions and rehire rules are deferred: unavailable options are hidden or shown disabled, never invented. |
| D-031/D-058 | Manager may list their own employee record and read direct-report detail. |
| D-032 | ADR-004 defaults are the approved baseline; no UI behavior change beyond the existing session handling (§4.3). |
| D-033 | Raw IP addresses are never displayed; there is no IP field or screen in the web UI. |

### 2.3 Constraints from security and contracts

- Backend is the sole authority for authentication, authorization, tenant isolation, and business rules ([[AGENTS]] guardrails, [[SECURITY-DESIGN]]).
- Frontend permission checks are **usability only**: they hide/disable controls, they never substitute for backend enforcement.
- Do not log tokens, passwords, precise location, or unnecessary personal data in the browser ([[AGENTS]], [[SECURITY-DESIGN]]).
- API shapes are owned by SA in [[API-CONTRACT]] and `openapi.yaml`. The canonical error envelope is RFC 9457 `application/problem+json` with an application `code` extension and optional `trace_id` ([[API-CONTRACT]] §7); the UI maps `code`, never the human-readable `title`/`detail`. The error-code registry is [[API-CONTRACT]] §7 and is canonical (M-03 is closed on the frontend side; the web client defines no codes of its own). Endpoint fields and status enums that are not published remain **TODO**.

## 3. Component/module boundaries

### 3.1 Repository layout

Per [[HRIS-basic-knowledge#9. Tech Stack]], web lives in `apps/web`. Proposed internal structure (to be confirmed against the actual repository before implementation):

```
apps/web/
  app/                  # Next.js App Router
    (auth)/             # unauthenticated route group (login, change-password)
    (app)/              # authenticated shell route group
      dashboard/
      employees/
      organization/
      attendance/
      leave/
      settings/
    layout.tsx
    error.tsx
    not-found.tsx
  components/           # shared presentational + composite UI
  features/             # feature modules (data hooks, forms, views) per domain
  lib/
    api/                # typed API client + error mapping
    auth/               # session/token handling (browser)
    permissions/        # permission helpers for UI gating
  middleware.ts         # edge guard for auth redirect
```

### 3.2 Layering

- **Routing / App Router** (`app/`): layouts, route groups, server components for shell and initial data.
- **Feature modules** (`features/<domain>/`): components, hooks, form schemas, query/mutation functions.
- **API client** (`lib/api/`): single place for base URL, auth header injection, error normalization.
- **Auth** (`lib/auth/`): in-memory access token, refresh orchestration, logout.
- **Permissions** (`lib/permissions/`): maps the principal's permissions to navigation and control visibility.
- **UI components** (`components/`): accessible, presentational, no business rules.

### 3.3 Boundary rules

- UI components never encode business rules; they render server-provided results and messages ([[AGENTS]] guardrails).
- Feature modules do not call `fetch` directly; they go through the API client.
- Only `lib/auth` manipulates tokens.
- Permission gating is centralized in `lib/permissions`, not scattered ad hoc.

## 4. Runtime flow

### 4.1 Route groups and single authenticated shell

- `(auth)` group: unauthenticated pages (login, forced password change). Centered layout, no app chrome.
- `(app)` group: the **single authenticated shell** (sidebar/topbar, navigation, user menu). All authenticated screens render inside this one shell layout.
- Route groups do not affect the URL; they only organize layouts.
- Role-based navigation is derived from the principal's permissions; a role never sees a nav item it cannot use.

### 4.2 Server vs client components

Default to **React Server Components** for the shell, layout composition, and read-only initial rendering. Use **client components** only where interactivity is required:

- Forms and inputs.
- Tables with client-side filtering/pagination where the API supports it.
- Components needing the in-memory access token or browser APIs.

Rules:
- The access token lives in memory (client). Server components must not need it directly; data fetching that requires auth happens through the API client on the client, or via a server route that reads the refresh cookie (see 4.3). The exact split is **TODO** pending the API contract and hosting model.
- Do not put secrets or tokens into server-rendered HTML or serialized props.

### 4.3 Auth flow (D-008)

1. **Login:** the user submits email, password, and (for hosted deployments) an optional company code to the backend (D-019). Backend sets the refresh token as an `httpOnly`, `Secure`, `SameSite` cookie and returns a short-lived access token plus the principal (user, roles, permissions).
2. **Access token:** kept **in memory** (React context/store). Never in `localStorage`/`sessionStorage`. It is short-lived: **15 minutes**, the adopted default in [[ADR-004-sys-security-parameters]] (AUTH-P-01, configurable).
3. **Authenticated requests:** API client attaches `Authorization: Bearer <access>`.
4. **Silent refresh:** the client refreshes proactively shortly before expiry, and reactively on `401 AUTH_TOKEN_EXPIRED`, by calling `POST /auth/refresh`; the browser sends the `httpOnly` refresh cookie automatically. The backend rotates on first use, returns the existing successor on an eligible grace retry, and revokes the family on reuse outside grace (D-008/D-057).
5. **Single-flight refresh:** refresh calls are de-duplicated. Concurrent requests that need a new token await the same in-flight refresh promise and then retry **once** with the new token. There is no retry loop and no parallel refresh storm; the server keeps a 30-second grace window that returns the same immediate successor (AUTH-P-10 in [[ADR-004-sys-security-parameters]]). `503 AUTH_REFRESH_UNAVAILABLE` preserves the session cookie and is surfaced as a transient error, allowing explicit retry without an automatic refresh loop.
6. **Refresh outcomes:** `AUTH_UNAUTHENTICATED`, `AUTH_SESSION_REVOKED`, or `AUTH_TOKEN_REUSED` clear the in-memory session and route to login. `AUTH_TOKEN_REUSED` is treated as a security event and is never retried. Any other refresh failure falls back to the same login redirect.
7. **Logout:** call the logout endpoint (revokes session) and clear in-memory state and any cached principal.
8. **Forced password change (D-014):** if login returns `must_change_password` (or a protected call returns `403 AUTH_PASSWORD_CHANGE_REQUIRED`), redirect to the change-password screen and block the shell until changed. Only change-password and logout are available in that state; the change flow is described in 4.3.3.

CSRF note: refresh and logout are cookie-driven and therefore CSRF-relevant. The adopted defense is **Origin/Referer validation plus a double-submit CSRF token** (AUTH-P-08 in [[ADR-004-sys-security-parameters]]): the server issues a CSRF value the client can read, and the client echoes it in a request header on refresh/logout. Exact cookie/header names and token lifetime remain implementation details to confirm with SA (AUTH-OQ-07). Bearer-authenticated calls are not CSRF-susceptible.

Cookie behavior the web must respect (AUTH-P-07): the refresh cookie is `HttpOnly`, `Secure` (except localhost development), `SameSite=Lax`, `Path=/auth`, and host-only (no broad `Domain`). Because it is `SameSite=Lax`, the web app and API must be deployed same-site (or behind one origin) for it to be sent; a cross-site deployment would need a different, explicitly approved cookie policy.

### 4.3.1 Login UX (D-019)

- Fields: **email**, **password**, and an **optional company code**. The company code is shown only where the deployment requires it (hosted multi-tenant); single-tenant/self-hosted installs do not need it. It is a plain text field, never a tenant picker.
- All credential failures show the same generic message. The UI must not reveal whether the email exists, which tenant it belongs to, or whether the company code matched.
- `429 AUTH_RATE_LIMITED` shows a non-enumerating "too many attempts, try again later" message, honors `Retry-After` when present, and disables submit during the cooldown. There is no automatic retry loop.
- `403 AUTH_ACCOUNT_DISABLED` shows that the account or company is inactive and to contact an administrator. It does not reveal tenant membership or account details, and no session is established.
- A successful login with `must_change_password` routes directly to the forced change-password screen (4.3.3) instead of the shell.
- No `tenant_id` field, hidden input, or header is ever sent (D-009).

### 4.3.2 Admin-assisted password reset UI (D-014, D-017)

- Entry point: user administration (requires `user:manage`; in the MVP matrix only Company Admin holds it).
- Form fields: the target user (read-only context), a **temporary password** input (type `password`, never prefilled and never generated by the client), and an optional **reason**. The admin types the temporary password; the UI never generates one.
- Client-side hint only: minimum 12 characters, passphrases encouraged. The server validates the policy and returns `400 AUTH_PASSWORD_POLICY`, mapped to the password field; the client hint is not the authority.
- On submit the form is disabled while pending. On success the server returns **204**. The UI immediately clears the password from form state, shows a confirmation, and tells the admin to deliver the temporary password out of band; it never displays, echoes, stores, or logs the password.
- The target user's sessions are revoked server-side; the target user must change the password at next login.

### 4.3.3 Password-policy UX (D-022)

- Minimum **12 characters**; passphrases are encouraged.
- No composition hints ("must contain uppercase/digit/symbol") and no strength meter that implies mandatory composition.
- No expiry messaging or periodic-change prompts in the MVP.
- Client validation is usability only; the server enforces the policy. The only mandatory change flow is the forced change after an admin reset.
- **Forced change flow:** the screen collects `current_password` and `new_password`; it never shows or generates a password. `400 AUTH_PASSWORD_POLICY` maps to the new-password field with the policy summary, and a failed current password maps to a generic credential message. On `204`, the restricted state is cleared and the session is re-established through a single refresh; if refresh fails, the user returns to login. Other sessions are revoked server-side.

### 4.4 Guards

- **Middleware** (`middleware.ts`): coarse redirect. If no refresh cookie is present, redirect unauthenticated users to login; keep it free of business logic and heavy work (Edge runtime).
- **Layout guard** in `(app)/layout.tsx`: verifies the session (refresh/principal) and renders the shell or redirects.
- **Role/permission gating:** navigation and route-level UI gating by permission; the backend still enforces every request (D-005, D-009).
- No tenant selection in the UI; tenant is implicit in the principal (D-009).

### 4.5 Navigation model

- Nav items are declared with the permission they require; items are filtered by the principal's permission set.
- Sections mirror the MVP web pages ([[HRIS-MVP-demo]] §5): Dashboard, Karyawan (Employees), Organisasi (Organization), Kehadiran (Attendance), Cuti (Leave), Pengaturan (Settings).
- Manager sees approval-oriented leave views for **direct reports only** (D-015); no team-wide or peer data, and no team attendance view in MVP. HR Admin is tenant-wide and is the approval fallback when an employee has no manager, but may never approve their own request. Company Admin administers users and company settings but is not an automatic approver ([[PERMISSION-MATRIX]] §4–§6).
- **Pengaturan** is limited to company/tenant configuration (`company_settings:manage`; Company Admin only in the MVP matrix) and maps to `GET/PATCH /company-settings` (M-16). Fields are those published in the `CompanySettings` / `CompanySettingsInput` schemas (§6). Leave-type and holiday administration are separate Cuti administration surfaces gated by `leave_type:manage` / `holiday:manage` (Company Admin and HR Admin), not part of company settings.
- **Organisasi** work-location editing respects the M-07 permission split: identity fields under `work_location:manage`, attendance-policy fields under `attendance_config:manage`, in separate permission-scoped sections (§6).
- Role-based navigation is **usability only**: it hides or disables controls but never replaces backend authorization (D-005).

## 5. Data flow

### 5.1 Fetching

- One API client owns base URL (from environment), auth header injection, and error normalization.
- Use a server-state library for caching, invalidation, and retries (e.g., the project's chosen data-fetching layer). **Open:** confirm whether the repository standardizes on a specific library before scaffolding; do not introduce one without agreement.
- Reads are permission- and tenant-scoped by the backend; the UI simply renders what the API returns.

### 5.2 Mutations

- Forms submit through the API client; on success, invalidate affected queries.
- Optimistic updates only where safe and reversible; leave-balance and approval views should refetch authoritative state after mutation (never assume the client-side balance is correct).
- All mutations are idempotent where the backend defines idempotency; the UI must not assume a request succeeded until the API responds.

### 5.3 Form handling

- **React Hook Form** for form state and submission.
- **Zod** schemas shared via `packages/shared` for client-side shape validation where the backend publishes matching schemas.
- Client validation is usability only; the server re-validates everything.
- Field-level errors map from the API error response; unknown errors fall back to a generic message.

### 5.4 Error mapping

A single mapper in `lib/api` converts the backend error envelope into a UI-friendly shape (field errors from `errors[]`, form-level message, auth errors, not-found, forbidden). The canonical envelope is RFC 9457 `application/problem+json` with a `code` extension and optional `trace_id` ([[API-CONTRACT]] §7). The mapper switches on `code` (HTTP status only as a fallback), never on localized `title`/`detail` text. [[API-CONTRACT]] §7 is the canonical registry (M-03); the web client defines no codes and does not maintain a parallel vocabulary.

Auth/session codes handled explicitly by the client:

| Code | HTTP | Web behavior |
|---|---|---|
| `AUTH_UNAUTHENTICATED` | 401 | No valid session: clear state and go to login. |
| `AUTH_FORBIDDEN` | 403 | Not permitted: show "not permitted", hide the action, do not retry. |
| `AUTH_TOKEN_EXPIRED` | 401 | Single-flight refresh, then retry the original request once; on refresh failure go to login. |
| `AUTH_TOKEN_REUSED` | 401 | Security event: clear state, go to login, never retry. |
| `AUTH_SESSION_REVOKED` | 401 | Clear state, go to login with a "session ended" message. |
| `AUTH_ACCOUNT_DISABLED` | 403 | Show inactive account/company message and contact-admin guidance; clear state; no retry. |
| `AUTH_PASSWORD_CHANGE_REQUIRED` | 403 | Redirect to the forced change-password screen and block the shell. |
| `AUTH_RATE_LIMITED` | 429 | Show a cooldown message, honor `Retry-After`, disable the action until then; no automatic retry. |
| `AUTH_PASSWORD_POLICY` | 400 | Map to the password field; show the policy summary (minimum 12 characters, passphrase encouraged). |
| `TENANT_CONTEXT_FORBIDDEN` | 400 | Client defect: the client must never send tenant context. Show a generic error and report it; never retry with a tenant value. |

Requirements:

- Every other code, including domain codes (attendance, leave, validation, generic) and any unknown or newly added code, is handled generically: show a safe message (the API `detail` only if it is meant for end users, otherwise a generic message), keep user input, and never expose internal details. Unknown codes must not break the UI and must not be matched by `title`/`detail` text.
- Distinguish 401 (re-auth), 403 (not permitted), 404 (not found / cross-tenant), 409/422 (business validation), 429 (cooldown), 5xx (generic).
- Never surface raw stack traces or internal details.
- Never leak another tenant's existence through differentiated messages; follow the backend's contract.

## 6. API interactions

- The **OpenAPI document** maintained by the backend is the machine-readable contract ([[API-CONTRACT]] §1). The web client is typed from it where practical.
- This document assigns screens to published endpoints but does **not** define request/response fields, status enums, or error codes. Where [[API-CONTRACT]] / `openapi.yaml` is silent, the item is **TODO** (§13.4) and is not invented here.
- MVP API domains the web consumes ([[API-CONTRACT]] §3): Authentication/users (login with optional company code, refresh, logout, change-password, admin reset), Organization and employee, Attendance (tenant-wide read/summary for HR Admin; clock-in/out is mobile ESS), Leave (web submission where MVP §5 lists it, approval, cancellation, balance reads for HR/Admin), Dashboard.
- **Pengaturan / company settings (M-16):** `GET /company-settings` (read) and `PATCH /company-settings` (update), permission `company_settings:manage`, Company Admin only in the MVP matrix. Editable fields come from `CompanySettingsInput`: `name`, `default_timezone`, `default_work_start_time`, `default_work_end_time`, `default_working_days`, `default_late_grace_minutes`, `default_gps_accuracy_threshold_m`, `annual_leave_entitlement_days`. `slug` is read-only and appears only in the `CompanySettings` GET response. Work-location values override these tenant defaults. The form loads via GET, submits a partial PATCH of changed fields, and validates `HH:mm` times, weekday numbers 1–7, and non-negative numeric values client-side (usability only).
- **Organisasi / work locations (M-07):** the permission split is not merged. `PATCH /work-locations/{id}` covers work-location identity (name, coordinates, timezone; `work_location:manage`), while `PATCH /work-locations/{id}/attendance-policy` covers attendance policy (radius, accuracy threshold, grace, schedule, working days; `attendance_config:manage`). The UI renders two permission-scoped sections with separate submit actions, and never sends policy fields through the identity endpoint. `GET /work-locations` is readable by HR/attendance administrators; [[API-CONTRACT]] §3 lists `employee:manage` or `attendance_config:manage`, while [[ADR-004-sys-security-parameters]] lists `work_location:manage` or `attendance_config:manage` (read-permission discrepancy tracked as OQ-FE-11 and not guessed in the UI). Contract note: the checked-in `openapi.yaml` at the time of writing still shows a single `PATCH /work-locations/{id}`; the attendance-policy sub-resource must be published by SA before policy-field wiring is final (OQ-FE-11).
- Tenant identity is never sent by the client; the backend derives it from the principal (D-009).

### 6.1 EMP identity pages (Karyawan) integration contract

Scope: the web employee directory for HR administrators plus the Manager direct-report read view. Employee self-service (own profile, own data) uses `employee:read:own` in the Flutter ESS app (D-010) and is not duplicated on web (L-07); web ESS remains out of MVP. Manager access uses `employee:read:team`, scoped to direct reports only (D-015).

#### 6.1.1 Routes

| Route | Purpose |
|---|---|
| `/employees` | List with filters and cursor pagination |
| `/employees/new` | Create form |
| `/employees/{id}` | Detail |
| `/employees/{id}/edit` | Edit form |

Status change is a confirmation dialog launched from detail/edit. There is **no delete route and no delete action**: `DELETE /employees/{id}` is explicitly not in MVP; deactivation is a status change through `PATCH /employees/{id}`.

#### 6.1.2 Permission gating

| Principal | Permission | Web behavior |
|---|---|---|
| Company Admin | `employee:manage` | Karyawan nav item; list, detail, create, edit, status change. |
| HR Admin | `employee:manage`; `user:provision` | Same as Company Admin for EMP. May provision an **Employee** login account for an existing employee (D-029, §6.1.11); cannot assign any other role. General user administration and password reset stay behind `user:manage` (Company Admin). |
| Manager | `employee:read:own`, `employee:read:team` | Karyawan shows the Manager's own record (D-058). Direct-report detail is read-only (D-031). Create, edit and status controls are absent. |
| Employee | `employee:read:own` | No web Karyawan surface; own profile is ESS/mobile. |

Gating is centralized in `lib/permissions` and is usability only; the backend enforces every request (D-005, D-009).

#### 6.1.3 Field groups

The published `Employee`, `EmployeeCreateInput`, `EmployeeUpdateInput`, and `EmployeeStatus` schemas in `openapi.yaml` are the field authority (final EMP contract, 2026-12-18).

| Group | Field (`openapi.yaml`) | Response | Create | Update | Notes |
|---|---|---|---|---|---|
| Identity | `employee_no` | required | required | not accepted | Immutable after create. |
| Identity | `full_name` | required | required | optional | |
| Identity | `status` | required | optional, default `ACTIVE` | optional | `EmployeeStatus` = `ACTIVE`, `PROBATION`, `CONTRACT`, `RESIGNED`, `INACTIVE`. Creation is limited to `ACTIVE`/`PROBATION`/`CONTRACT`. `RESIGNED`/`INACTIVE` deactivate the record and set `deactivated_at` server-side. |
| Employment | `join_date` | required | required | not accepted | Date. |
| Employment | `deactivated_at` | nullable | – | – | Server-managed; read-only. |
| Employment | `department_id`, `position_id`, `work_location_id`, `manager_id` | nullable | optional | optional (nullable) | UUID references; display labels are resolved through the respective list endpoints, never embedded. |
| Contact | `email`, `phone` | nullable | optional | optional | Personal data; show on detail only, not in the list. |
| Personal | `birth_date`, `address` | nullable | optional | optional | Personal data; detail and form only, never the list. |
| Account | `user_id` | nullable | not accepted | not accepted | Derived, read-only response field only. The authoritative relation is `users.employee_id`; the UI never sends `user_id` and never edits account, role, or password here (those stay under `user:manage`). |

A new employee defaults to `ACTIVE` when `status` is omitted; the create form offers only `ACTIVE`, `PROBATION`, and `CONTRACT`.

#### 6.1.4 List page

- **Published query parameters:** `cursor`, `limit` (1–100, default 20), `status`, `department_id`, `search` (max 200; case-insensitive match on `employee_no` or `full_name`).
- **Search:** server-side only, debounced; it never filters the current page client-side across cursor pages. Changing search resets pagination.
- **Cursor handling:** `cursor` is opaque and the response is `{data, pagination: {next_cursor, has_more}}`. Keep a cursor stack (push on "next", pop on "back"), never parse or synthesize a cursor, and reset the stack whenever a filter or search changes. No offset or page-number math.
- **Filters:** status select limited to `EmployeeStatus` values; department select loaded from `GET /departments` (requires `employee:manage`). Filter changes are debounced and refetch from the first page.
- **Table columns:** `employee_no`, `full_name`, department, position, `status`, `join_date`. No birth date, address, or other personal data in the list. Rows link to detail.
- **Manager scope:** The Karyawan list uses `employee:read:own` and displays the server-scoped own record (D-058). Direct-report detail uses `employee:read:team` and is reached through an authorized detail link (D-031).

#### 6.1.5 Detail page

- `GET /employees/{id}` renders the field groups above (identity, employment, contact, personal) plus a status badge.
- Access: `employee:manage` (tenant-wide), `employee:read:team` (Manager, direct report only), or `employee:read:own` (ESS/mobile). The web shows the Manager read view; the Employee self view is not a web surface.
- `404` (including cross-tenant identifiers) renders the generic not-found state; the UI never differentiates "does not exist" from "belongs to another tenant" (D-009).
- Actions: **Edit** and **Change status**, both gated by `employee:manage`; **Provision Employee account** when permitted (D-029, §6.1.11). No delete action.
- A failed or forbidden detail request does not leak partial data.

#### 6.1.6 Create, edit, and status change

- **Create:** `POST /employees` with `EmployeeCreateInput`. Required markers mirror the schema (`employee_no`, `full_name`, `join_date`); `status` is optional and defaults to `ACTIVE`, limited to `ACTIVE`/`PROBATION`/`CONTRACT`. `user_id` is not accepted. On `201`, navigate to the new detail and invalidate the list.
- **Edit:** `PATCH /employees/{id}` with `EmployeeUpdateInput` (at least one property), sending only changed fields. `employee_no` and `join_date` are not updatable and are shown read-only.
- **Status change (basic profile management only, D-030):** a confirmation dialog that names the target status and states that `RESIGNED`/`INACTIVE` deactivate the record rather than delete it. It submits `PATCH /employees/{id}` with `{status}`. Complex transition and rehire rules are deferred: options the API does not accept are hidden or shown disabled as "not available yet", and no rehire/transition wizard is invented. A disallowed transition returns `409 EMP_INVALID_STATUS_TRANSITION`, shown on the dialog without changing the record. No reason field is added unless SA publishes one (TODO).
- **Update strategy is pessimistic:** the mutation is disabled while pending and the detail/list are refetched after success. Optimistic row merging is not used because optimistic concurrency (ETag/`updated_at` precondition) is undecided ([[API-CONTRACT]] §13); last-write-wins is not assumed safe.
- On any failure the form keeps user input and stays open.

#### 6.1.7 Error mapping

| Status / code | UI behavior |
|---|---|
| `400 BAD_REQUEST` | Malformed request (bad JSON, wrong type, unknown property). Form-level message; keep input. |
| `401` auth codes | Handled by the global auth flow (§5.4). |
| `403 AUTH_FORBIDDEN` | "Not permitted": hide the action, no retry. |
| `404` | Generic not-found; same message for an unknown or cross-tenant path identifier. |
| `409 EMP_DUPLICATE_EMPLOYEE_NO` | Duplicate field error on `employee_no`. |
| `409 EMP_DUPLICATE_EMAIL` | Duplicate field error on `email`. |
| `409 EMP_USER_ALREADY_LINKED` | Form-level account-link message; do not retry with a different `user_id` from the EMP form. |
| `409 EMP_INVALID_STATUS_TRANSITION` | Status dialog message; keep the previous status and show the allowed-action guidance from the API. |
| `422 VALIDATION_FAILED` | Field errors from the payload; keep input. |
| `422 EMP_MANAGER_SELF` | Manager field error: an employee cannot be their own manager. |
| `422 EMP_MANAGER_CYCLE` | Manager field error: the selection would create a reporting cycle. |
| `422 EMP_INVALID_REFERENCE` | Field/form error on the referenced department, position, work location, or manager; refresh the options and keep input. |
| `429` | Cooldown message, honor `Retry-After`, disable submit. |
| `5xx` / network | Generic error with retry; no sensitive data in logs. |

#### 6.1.8 UI states

Each region (list, detail, form) implements:

- **Loading:** skeleton rows/cards matching the final layout; the submit button shows a pending state.
- **Empty:** no employees, or no results for active filters with a "clear filters" action; the create action shows only with `employee:manage`.
- **Error:** human-readable message plus retry; no stale rows shown as current.
- **Success:** rendered data; after mutations the authoritative response/refetch is shown.

Accessibility: labeled form controls, field-level error associations (`aria-describedby`), a focusable status dialog with an accessible name, keyboard-operable table rows, and status text that is not conveyed by color alone. Responsive: the table scrolls horizontally or degrades to cards on narrow viewports.

#### 6.1.9 Validation

- Shared Zod schemas live in `packages/shared` and mirror only **shape**: required strings, `email` format, UUID format, date format, `EmployeeStatus` enum membership, and published max lengths. No business rules (uniqueness, status transitions, manager cycle, work-location assignment, tenant) are evaluated in the browser.
- The server re-validates everything; client errors are usability only. Server field errors override client messages.

#### 6.1.10 EMP contract dependencies (TODO)

| Item | Status |
|---|---|
| Status transition matrix (for example reactivation from `RESIGNED`) | Deferred by D-030 beyond basic profile management. The UI renders server results only, hides or disables unavailable options, offers no client-side transition logic, and surfaces `409 EMP_INVALID_STATUS_TRANSITION`. |
| Optimistic concurrency / ETag | TODO ([[API-CONTRACT]] §13); the UI stays pessimistic until decided (OQ-FE-13). |
| Manager direct-report list | Deferred. D-058 permits only the Manager's own record in Karyawan. |
| Status display labels and i18n | TODO (OQ-FE-05): enum values are canonical, localized labels are not defined. |
| Manager option source for `manager_id` | TODO: the employee-picker endpoint/source is not confirmed; do not free-type a UUID. |
| Whether `POST /employees` can create an account, not just link `user_id` | Account administration stays under `user:manage` and the D-029 provisioning flow; the EMP form treats `user_id` as derived/read-only. |

#### 6.1.11 Provision Employee account (D-029)

- **Entry point:** the Account section of the employee detail page. Show the action only when the principal holds `user:provision` **and** the employee has no linked account (derived `user_id` is null). If `user_id` is present, show the linked account read-only and no provision action; a second link is rejected with `409`.
- **Permission:** `user:provision` allows provisioning only, never general user management. The role selector is **fixed to Employee**, rendered read-only/disabled; no Company Admin, HR Admin, or Manager option is ever shown. Company Admin retains full user/role management through `user:manage`, outside this flow. HR Admin does not receive unrestricted `user:manage`.
- **Tenant:** the employee is addressed by the route id; no tenant field is sent (D-009).
- **API:** `POST /employees/{id}/account` guarded by `user:provision`; request `{email, temporary_password}`; the server fixes the role to Employee and returns `201` with the Employee account. No plaintext password is returned.
- **Form:** employee context is read-only; role is shown read-only as Employee. Fields are `email` and `temporary_password` (type `password`, admin-supplied, never prefilled, never generated by the client, cleared from state on success). A minimum-12-character hint is usability only (D-022); the server validates policy.
- **Success state:** on `201`, clear the password from form state, show a confirmation plus the audit note below, and refetch the detail so the derived `user_id` appears. The password is never displayed, echoed, stored, or logged.
- **Error states:** `400 BAD_REQUEST` (malformed), `403 AUTH_FORBIDDEN` (missing permission or a non-Employee role; hide the action, no retry), `404` (generic not-found for unknown or cross-tenant employee id), `409` (account already linked), `422 VALIDATION_FAILED` (field errors such as password policy), `429` (cooldown), `5xx`/network (generic retry). No credential material appears in any error message.
- **Audit note:** the UI states that provisioning is tenant-scoped and recorded in the audit log (D-029). There is no audit-log screen in MVP.

## 7. Failure handling

### 7.1 UI states

Every data region implements four explicit states:

- **Loading:** skeletons consistent with final layout.
- **Empty:** explanatory message plus the permitted primary action (if any).
- **Error:** human-readable message, retry affordance, and no partial/stale data shown as current.
- **Success:** rendered content.

### 7.2 Failure categories

| Situation | UI behavior |
|---|---|
| Access token expired | Silent refresh, then retry once; on failure → login. |
| 401 after refresh fails | Clear session, redirect to login. |
| 403 | Show "not permitted"; hide the action; do not retry. |
| 404 / cross-tenant | Show not-found; do not reveal existence. |
| Validation (4xx business) | Map to fields/form; keep user input. |
| Network/offline | Show retry; no offline mutation queue (attendance is online-only per D-006; leave behavior per contract). |
| 5xx | Generic error + retry; log without sensitive data. |

### 7.3 Error boundaries

Route-level `error.tsx` boundaries prevent a single failing region from breaking the shell. Global `not-found.tsx` handles unknown routes.

## 8. Security and tenant isolation

- The web is **untrusted**: all authorization and tenant isolation are enforced by the backend (D-009, [[PERMISSION-MATRIX]] §7). UI gating is usability.
- Tokens: refresh in httpOnly Secure cookie; access in memory only. Never persist tokens in web storage.
- Do not render data the API did not return for the principal; do not request other employees' data by ID unless the API authorizes it.
- Minimize personal data on screen; avoid showing precise location or unnecessary fields ([[SECURITY-DESIGN]]).
- No secrets in client bundles; only public env vars (`NEXT_PUBLIC_*`) reach the browser.
- CSP and security headers are a deployment concern to coordinate with SA; **TODO** confirm.
- Audit display is out of MVP scope; the `audit_log:read` permission exists but there is no screen yet ([[PERMISSION-MATRIX]]).
- No raw IP address is displayed anywhere in the web UI (D-033); there is no IP field or screen.

## 9. Observability

- Client error and performance telemetry is **TODO**; no paid service without approval.
- Never log tokens, passwords, precise location, or full personal records.
- Use framework error reporting (`error.tsx`) and, if added, a privacy-safe logger agreed with SA/QA.

## 10. Alternatives and trade-offs

- **Token storage:** in-memory access + httpOnly refresh cookie chosen for XSS resistance (D-008). Trade-off: page reload requires a refresh call.
- **Server vs client components:** default server for shell/read paths, client only for interactivity. Trade-off: some auth-dependent reads are necessarily client-side until a server-side session bridge is designed.
- **Single shell:** one `(app)` layout instead of per-section shells; simpler and consistent. Trade-off: less per-section layout freedom.
- **Permission-based nav vs role-based nav:** permission-based chosen (D-005) so roles can evolve. Trade-off: nav config must stay in sync with the permission catalog.
- **No client business rules:** the UI stays thin and the backend authoritative. Trade-off: more dependency on API contract completeness.

## 11. Rollout/migration

- No application code exists yet at the time of writing; this is a design baseline ([[CURRENT-STATE]]).
- Implementation sequence follows [[HRIS-MVP-demo]] §7: login and roles → organization/employees → attendance web → leave approval web → dashboard.
- Work that can start before the API contract is finalized: shell, route groups, auth scaffolding against D-008, design system/accessible components, permission gating helpers, and test harness setup.
- Work blocked on the contract: all request/response typing, error mapping, status rendering, and screen-to-endpoint wiring.

### 11.1 Screen inventory (MVP §5 web) and contract dependencies

| Screen | Primary roles | Depends on API contract |
|---|---|---|
| Login | All | `POST /auth/login`; email + password + optional company code (D-019); 401 generic, 403 disabled, 429 rate-limited |
| Forced change password (D-014, D-022) | All | `POST /auth/change-password`; `403 AUTH_PASSWORD_CHANGE_REQUIRED` gate; no generated password |
| Admin password reset | Company Admin (`user:manage`) | `POST /users/{userId}/password-reset`; admin supplies temporary password + reason; 204; no password displayed (D-017) |
| Dashboard (summary) | HR Admin, Company Admin | TODO — dashboard endpoints |
| Karyawan list / detail / form | HR Admin, Company Admin (manage); Manager (direct-report read) | `GET/POST /employees`, `GET/PATCH /employees/{id}`; integration contract in §6.1. Manager has a read-only self-list and direct-report detail (D-031/D-058) |
| Organisasi (departments, positions, work locations) | Company Admin, HR Admin (per matrix) | Departments/positions: TODO. Work locations: `GET /work-locations`; identity `PATCH /work-locations/{id}` (`work_location:manage`); policy `PATCH /work-locations/{id}/attendance-policy` (`attendance_config:manage`) — M-07 |
| Kehadiran (attendance recap/read) | HR Admin, Company Admin | TODO — attendance read endpoints; Manager/Employee self views are mobile ESS |
| Cuti: submission | Employee, Manager (self, per matrix); MVP §5 web | TODO — leave endpoints; split from mobile ESS pending OQ-FE-10 |
| Cuti: approval queue | Manager (direct reports), HR Admin (fallback) | TODO — leave decide endpoints |
| Pengaturan (company settings) | Company Admin (`company_settings:manage`) | `GET/PATCH /company-settings`; `CompanySettingsInput` fields; `slug` read-only (M-16) |
| Cuti administration (leave types, holidays) | Company Admin, HR Admin (`leave_type:manage`, `holiday:manage`) | TODO — `/leave/types`, `/holidays` endpoints; fields TODO |

Error codes are canonical via [[API-CONTRACT]] §7 (M-03). Status values, fields, and permissions not published there or in `openapi.yaml` remain **TODO** until [[API-CONTRACT]] and [[PERMISSION-MATRIX]] finalize them. Web ESS surfaces not listed in MVP §5 (own attendance history, leave balance/status, profile) are deferred to the Flutter app (L-07).

## 12. Testing

Aligned with [[TEST-STRATEGY]].

- **Unit:** permission helpers, error mapper, formatters, token/refresh logic (with mocked API).
- **Component:** forms and tables for loading/empty/error/success, accessibility roles, field validation.
- **Contract:** web client types against the published OpenAPI; fail on drift.
- **E2E (web steps of the MVP journey):** login → HR Admin creates employee → HR Admin sees attendance → Manager approves leave → HR Admin sees dashboard. Mobile steps (2, 4, 6) are covered by the mobile test suite, not here.
- **Role-negative E2E:** mirror [[PERMISSION-MATRIX]] §8 for web surfaces: e.g., Employee cannot open HR Admin screens, Manager cannot decide outside direct reports, HR Admin cannot self-approve, cross-tenant data is not visible.
- **Accessibility:** automated checks (axe) plus keyboard navigation on forms, tables, dialogs, and nav; target WCAG 2.1 AA.
- **Responsive:** verify tables degrade gracefully on narrow viewports (horizontal scroll or card layout) for Manager/HR workflows.
- Test tooling choice (e.g., Playwright) is **TODO**; do not add dependencies without approval.

## 13. Risks and open items

### 13.1 Risks

- **API contract not final:** most screen wiring is blocked; premature typing causes rework. Mitigation: build shell/auth/design system first.
- **Auth split (server vs client) ambiguity:** the access-in-memory model interacts with server components; needs SA confirmation.
- **CSRF protection for the refresh cookie:** Origin/Referer validation plus a double-submit token and `SameSite=Lax` are adopted defaults ([[ADR-004-sys-security-parameters]], AUTH-P-07/P-08); residual risk is implementation drift or a cross-site deployment that the cookie policy does not support.
- **Permission catalog naming not final:** nav gating could churn.
- **Status enums not final:** leave/attendance status rendering could churn.
- **Company-settings field set still provisional (M-16):** the endpoints and schema now exist, but the editable set is described as provisional pending final [[PERMISSION-MATRIX]] naming; mitigation: type the form from `openapi.yaml` and fail on drift.
- **Work-location permission split vs OpenAPI (M-07):** the UI separates `work_location:manage` from `attendance_config:manage`, but `openapi.yaml` still shows one PATCH path; mitigation: keep the two sections separate and do not wire policy fields until the sub-resource is published.
- **EMP status transitions are deferred (D-030, EMP-OQ-01):** the frontend must not infer allowed transitions; mitigation: render server state, hide or disable unavailable options, and surface `409 EMP_INVALID_STATUS_TRANSITION` without mutating the row.
- **Web/mobile ESS scope overlap (L-07):** MVP §5 lists Cuti submission on web while the ESS app owns the employee experience; mitigation: keep web Cuti minimal until OQ-FE-10 is resolved.
- **Scope creep into mobile:** keep web-only boundaries (D-010).

### 13.2 Can start now

- Next.js App Router skeleton, route groups, single authenticated shell.
- Auth client scaffolding for D-008 (in-memory access, refresh, logout, forced password change).
- Accessible component library, responsive table primitives, state components.
- Permission-gating helpers keyed to [[PERMISSION-MATRIX]] (marked proposed).
- Test harness and accessibility tooling (pending dependency approval).

### 13.3 Must wait for [[API-CONTRACT]]

- Typed API client and DTOs.
- Error envelope mapping and status value rendering.
- Every screen's data wiring and mutations.
- Contract tests.

### 13.4 Open questions

- OQ-FE-01 Auth endpoint shapes are published in `openapi.yaml` (login with optional company code, refresh, logout, change-password, admin reset); still open: whether server components can read the session or all auth-dependent reads stay client-side.
- OQ-FE-02 CSRF details for cookie-based refresh: resolved in principle by [[ADR-004-sys-security-parameters]] (Origin/Referer + double-submit token, `SameSite=Lax`); exact cookie/header names and token lifetime remain implementation details to confirm with SA.
- OQ-FE-03 Final permission identifier format and nav mapping.
- OQ-FE-04 Leave/attendance status enum values and display labels (i18n?).
- OQ-FE-05 Internationalization: UI copy language (product is Indonesian; documentation is English per D-013).
- OQ-FE-06 Approved data-fetching/state library and E2E framework.
- OQ-FE-07 Whether Manager has any web attendance view in MVP (SRS says team attendance is not MVP; [[PERMISSION-MATRIX]] marks it open/deferred).
- OQ-FE-08 Company Admin as approver? ([[PERMISSION-MATRIX]] open question.)
- OQ-FE-09 Company-settings resource shape is resolved: one resource with `GET/PATCH /company-settings` and the published `CompanySettings` / `CompanySettingsInput` schema (M-16). Still open: whether the editable field set changes after final [[PERMISSION-MATRIX]] naming.
- OQ-FE-10 Exact split of Cuti between web (MVP §5 lists "pengajuan dan approval") and the mobile ESS form, and whether employees submit leave on web in the demo.
- OQ-FE-11 Publication of `PATCH /work-locations/{id}/attendance-policy` in `openapi.yaml`; reconciliation of the `GET /work-locations` read permission ([[API-CONTRACT]] §3 says `employee:manage` or `attendance_config:manage`, [[ADR-004-sys-security-parameters]] says `work_location:manage` or `attendance_config:manage`); and ownership of `is_active` between `work_location:manage` and `attendance_config:manage` (M-07).
- OQ-FE-13 EMP update concurrency: optimistic concurrency (ETag/`updated_at` precondition) is undecided ([[API-CONTRACT]] §13); until decided the UI uses pessimistic refetch and does not assume last-write-wins is safe.

## Related documents

- [[AGENTS]]
- [[ORCHESTRATOR]]
- [[INDEX]]
- [[DECISION-REGISTER]]
- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[SYSTEM-ARCHITECTURE]]
- [[AUTHENTICATION-ARCHITECTURE]]
- [[ADR-004-sys-security-parameters]]
- [[API-CONTRACT]]
- [[SECURITY-DESIGN]]
- [[DATABASE-DESIGN]]
- [[PERMISSION-MATRIX]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[TEST-STRATEGY]]
- [[DOCUMENTATION-STANDARDS]]
- [[TEMPLATE-SYSTEM-DESIGN]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-17 | Created web frontend architecture baseline from approved decisions D-005/D-008/D-009/D-010/D-011/D-013/D-014/D-015; API-dependent items marked TODO. | FE |
| 2026-12-17 | Reconciled D-017–D-024: login with optional company code, admin reset UX (204, no generated password), password-policy UX, manager direct-report scope, canonical RFC 9457 error mapping, Pengaturan↔company-settings (M-16, fields TODO), and deferred web ESS surfaces to match MVP §5 (L-07). Status remains `draft`. | FE |
| 2026-12-18 | Closed frontend contract references: M-03 error vocabulary now points to [[API-CONTRACT]] §7 with explicit auth-code behavior and generic unknown-code handling; M-16 maps Pengaturan to `GET/PATCH /company-settings` with the published schema fields, `company_settings:manage`, Company Admin; M-07 keeps `work_location:manage` and `attendance_config:manage` as separate UI/permission sections. Added auth UX for 15-minute silent refresh, single-flight refresh, double-submit CSRF + SameSite cookie behavior, 429/403 messaging, forced password change, and the admin reset form. Updated risks, open questions, and screen inventory. | FE |
| 2026-12-18 | Added §6.1 EMP identity integration contract: employee routes, permission gating, field groups vs published schemas, cursor list handling, detail, create/edit/status-change with pessimistic updates, error mapping (400/403/404/409/422), UI states, shared-Zod shape validation, and EMP contract dependencies. Recorded OQ-FE-12–14 (field/status naming conflicts, search/409/concurrency, Manager read) and updated the Karyawan screen row and risks. | FE |
| 2026-12-18 | Applied final SYS/EMP review fixes: `user_id` is a derived read-only response field and is not accepted on create/update (M-7); error mapping now uses the canonical registry codes (`BAD_REQUEST` 400, `VALIDATION_FAILED` and `EMP_MANAGER_SELF`/`EMP_MANAGER_CYCLE`/`EMP_INVALID_REFERENCE` 422, duplicates/state 409, cross-tenant path 404) (M-7); the Manager employee list is documented as not approved with detail-only as the current MVP-safe behavior (M-3); removed the note that both 400 and 422 are declared (H-1). | FE |
| 2026-12-18 | Aligned §6.1 with the final EMP contract: `employee_no`, `EmployeeCreateInput`/`EmployeeUpdateInput`/`EmployeeStatus`, five-value status with `ACTIVE` default, required `join_date`, declared `409` codes, `employee:read:team` for Manager and `employee:read:own` for ESS (web ESS out of MVP), and `users.employee_id` as the authoritative account link (`user_id` read-only/derived). Removed the resolved EMP contract conflicts from the TODOs; OQ-FE-13 now covers only update concurrency and OQ-FE-14 only Manager list-vs-detail scope. | FE |
| 2026-12-18 | Applied founder decisions D-029–D-033: added the `user:provision` Employee-account provisioning flow on employee detail with a fixed Employee role, permission gating, states, and audit note (§6.1.11, endpoint TODO); limited status/rehire UI to basic profile management with deferred transitions hidden or disabled (D-030); made Manager access detail-only with no employee list (D-031); recorded ADR-004 defaults as the baseline with no UI change (D-032); and confirmed no raw IP display (D-033). Removed OQ-FE-14 and added OQ-FE-15 for the unpublished provisioning contract. | FE |
| 2026-12-18 | Reconciled §6.1.11 with the published provisioning contract `POST /employees/{id}/account` (`user:provision`): `email` + admin-supplied `temporary_password`, server-fixed Employee role, `201` with the Employee account and no plaintext password, `403` for other roles, cross-tenant `404`, duplicate-link `409`. Removed OQ-FE-15 as resolved. | FE |
| 2026-12-29 | Aligned Manager Karyawan navigation and existing read-only scopes with the D-031 clarification in D-058. | FE |
| 2026-12-30 | Updated product display name under D-059. | orchestrator |
