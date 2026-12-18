---
id: ARCH-FE-001
type: system-design
status: draft
owner: FE
created: 2026-12-17
updated: 2026-12-17
tags: [hris, frontend, nextjs, architecture, web]
---

# System Design — Web Frontend (Next.js)

> Engineering documentation (English) per D-013. This document defines the web frontend architecture only. The Flutter ESS app is owned by the `mobile-engineer` and is not described here (D-010).

## 1. Context and scope

### 1.1 Purpose

Define how the Neoprism HRIS **web** application is structured, how it authenticates against the backend, how it fetches and mutates data, how it presents the MVP screens, and how it is tested. It is a design document, not implementation evidence.

### 1.2 In scope (web)

- Authentication entry point and the single authenticated application shell.
- Web screens for **Company Admin, HR Admin, Manager**, and the web surfaces listed in [[HRIS-MVP-demo]] §5 (including Cuti submission and approval).
- Data fetching, form handling, error presentation, and navigation.
- Frontend testing approach for the web.

### 1.3 Out of scope

- Flutter/ESS mobile screens, mobile GPS clock-in/out, mobile secure token storage (D-010, [[HRIS-basic-knowledge#11. Aplikasi Mobile (ESS)]]).
- Employee self-service surfaces that [[HRIS-MVP-demo]] §5 does not list for web (own attendance history, own leave balance and request status, profile). These are Flutter-owned and deferred on web (L-07).
- Backend business rules, authorization decisions, and tenant resolution (backend is authoritative; see [[SYSTEM-ARCHITECTURE]], [[SECURITY-DESIGN]]).
- API endpoint definitions, DTO fields, error codes, and status enums (owned by SA in [[API-CONTRACT]] / OpenAPI). Marked **TODO** until published.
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

### 2.3 Constraints from security and contracts

- Backend is the sole authority for authentication, authorization, tenant isolation, and business rules ([[AGENTS]] guardrails, [[SECURITY-DESIGN]]).
- Frontend permission checks are **usability only**: they hide/disable controls, they never substitute for backend enforcement.
- Do not log tokens, passwords, precise location, or unnecessary personal data in the browser ([[AGENTS]], [[SECURITY-DESIGN]]).
- API shapes are still `proposed` in [[API-CONTRACT]]. The canonical error envelope is RFC 9457 `application/problem+json` with an application `code` extension and optional `trace_id` ([[API-CONTRACT]] §7); the UI maps `code`, never the human-readable `title`/`detail`. Endpoint fields and status enums that are not published remain **TODO**.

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
2. **Access token:** kept **in memory** (React context/store). Never in `localStorage`/`sessionStorage`.
3. **Authenticated requests:** API client attaches `Authorization: Bearer <access>`.
4. **Refresh:** on expiry/401, the client calls the refresh endpoint (cookie sent automatically) to obtain a new access token. The backend rotates the refresh token and detects reuse (D-008). On refresh failure, the session is cleared and the user is sent to login.
5. **Logout:** call the logout endpoint (revokes session) and clear in-memory state.
6. **Forced password change (D-014):** if the principal indicates a temporary password, redirect to the change-password screen and block the shell until changed.

CSRF note: because the refresh cookie is used for token refresh, the API must define CSRF protection (SameSite plus any token header). **TODO:** confirm the mechanism in [[API-CONTRACT]]/[[SECURITY-DESIGN]] (AUTH-OQ-07).

### 4.3.1 Login UX (D-019)

- Fields: **email**, **password**, and an **optional company code**. The company code is shown only where the deployment requires it (hosted multi-tenant); single-tenant/self-hosted installs do not need it. It is a plain text field, never a tenant picker.
- All credential failures show the same generic message. The UI must not reveal whether the email exists, which tenant it belongs to, or whether the company code matched.
- No `tenant_id` field, hidden input, or header is ever sent (D-009).

### 4.3.2 Admin-assisted password reset UI (D-014, D-017)

- Entry point: user administration (requires `user:manage`; in the MVP matrix only Company Admin holds it).
- The admin enters the **temporary password** and a **reason**, then submits the reset request. The UI never generates a password itself.
- On success the server returns **204**. The UI shows a confirmation and tells the admin to deliver the temporary password out of band; it never displays, echoes, or logs the password.
- The target user's sessions are revoked server-side; the target user must change the password at next login.

### 4.3.3 Password-policy UX (D-022)

- Minimum **12 characters**; passphrases are encouraged.
- No composition hints ("must contain uppercase/digit/symbol") and no strength meter that implies mandatory composition.
- No expiry messaging or periodic-change prompts in the MVP.
- Client validation is usability only; the server enforces the policy. The only mandatory change flow is the forced change after an admin reset.

### 4.4 Guards

- **Middleware** (`middleware.ts`): coarse redirect. If no refresh cookie is present, redirect unauthenticated users to login; keep it free of business logic and heavy work (Edge runtime).
- **Layout guard** in `(app)/layout.tsx`: verifies the session (refresh/principal) and renders the shell or redirects.
- **Role/permission gating:** navigation and route-level UI gating by permission; the backend still enforces every request (D-005, D-009).
- No tenant selection in the UI; tenant is implicit in the principal (D-009).

### 4.5 Navigation model

- Nav items are declared with the permission they require; items are filtered by the principal's permission set.
- Sections mirror the MVP web pages ([[HRIS-MVP-demo]] §5): Dashboard, Karyawan (Employees), Organisasi (Organization), Kehadiran (Attendance), Cuti (Leave), Pengaturan (Settings).
- Manager sees approval-oriented leave views for **direct reports only** (D-015); no team-wide or peer data, and no team attendance view in MVP. HR Admin is tenant-wide and is the approval fallback when an employee has no manager, but may never approve their own request. Company Admin administers users and company settings but is not an automatic approver ([[PERMISSION-MATRIX]] §4–§6).
- **Pengaturan** is limited to company/tenant configuration (`company_settings:manage`; Company Admin only in the MVP matrix). Its API endpoint is not yet published (SA is adding it under M-16); fields are **TODO** and must not be invented beyond tenant/company configuration. Leave-type and holiday administration are separate Cuti administration surfaces gated by `leave_type:manage` / `holiday:manage` (Company Admin and HR Admin), not part of company settings.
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

A single mapper in `lib/api` converts the backend error envelope into a UI-friendly shape (field errors from `errors[]`, form-level message, auth errors, not-found, forbidden). The canonical envelope is RFC 9457 `application/problem+json` with a `code` extension and optional `trace_id` ([[API-CONTRACT]] §7). The mapper switches on `code` (HTTP status only as a fallback), never on localized `title`/`detail` text. The final code vocabulary is still under review (M-03); unknown codes fall back to a generic message. Requirements:

- Distinguish 401 (re-auth), 403 (not permitted), 404 (not found / cross-tenant), 409/422 (business validation), 5xx (generic).
- Never surface raw stack traces or internal details.
- Never leak another tenant's existence through differentiated messages; follow the backend's contract.

## 6. API interactions

- The **OpenAPI document** maintained by the backend is the machine-readable contract ([[API-CONTRACT]] §1). The web client is typed from it where practical.
- This document does **not** define endpoints, request/response fields, status enums, or error codes. All such references are **TODO** until SA publishes them in [[API-CONTRACT]] / OpenAPI.
- MVP API domains the web consumes ([[API-CONTRACT]] §3): Authentication/users (login with optional company code, refresh, logout, change-password, admin reset), Organization and employee, Attendance (tenant-wide read/summary for HR Admin; clock-in/out is mobile ESS), Leave (web submission where MVP §5 lists it, approval, cancellation, balance reads for HR/Admin), Dashboard.
- **Settings:** `company_settings:manage` exists in [[PERMISSION-MATRIX]], but no company-settings endpoint is published in [[API-CONTRACT]] yet. SA is adding it (M-16); the screen maps to that endpoint once published, and its fields are **TODO**. Only tenant/company configuration is in scope.
- Tenant identity is never sent by the client; the backend derives it from the principal (D-009).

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
| Login | All | TODO — auth endpoints; email + password + optional company code (D-019) |
| Forced change password (D-014, D-022) | All | TODO — auth endpoints |
| Admin password reset | Company Admin (`user:manage`) | TODO — reset endpoint; admin supplies temporary password + reason; 204; no password displayed (D-017) |
| Dashboard (summary) | HR Admin, Company Admin | TODO — dashboard endpoints |
| Karyawan list / detail / form | HR Admin, Company Admin | TODO — employee endpoints |
| Organisasi (departments, positions, work locations) | Company Admin, HR Admin (per matrix) | TODO — organization endpoints |
| Kehadiran (attendance recap/read) | HR Admin, Company Admin | TODO — attendance read endpoints; Manager/Employee self views are mobile ESS |
| Cuti: submission | Employee, Manager (self, per matrix); MVP §5 web | TODO — leave endpoints; split from mobile ESS pending OQ-FE-10 |
| Cuti: approval queue | Manager (direct reports), HR Admin (fallback) | TODO — leave decide endpoints |
| Pengaturan (company settings) | Company Admin (`company_settings:manage`) | TODO — endpoint pending SA (M-16); fields TODO, tenant/company configuration only |
| Cuti administration (leave types, holidays) | Company Admin, HR Admin (`leave_type:manage`, `holiday:manage`) | TODO — `/leave/types`, `/holidays` endpoints; fields TODO |

Status values, fields, and permissions for each screen are **TODO** until [[API-CONTRACT]] and [[PERMISSION-MATRIX]] finalize them. Web ESS surfaces not listed in MVP §5 (own attendance history, leave balance/status, profile) are deferred to the Flutter app (L-07).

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
- **CSRF protection for the refresh cookie:** must be specified by SA.
- **Permission catalog naming not final:** nav gating could churn.
- **Status enums not final:** leave/attendance status rendering could churn.
- **Company-settings contract gap (M-16):** the Pengaturan screen cannot be wired until SA publishes the company-settings endpoint; mitigation: build the shell and permission gate only, keep fields TODO.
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

- OQ-FE-01 Exact auth endpoint shapes (login request including the optional company code, refresh, forced change) and whether server components can read the session.
- OQ-FE-02 CSRF strategy for cookie-based refresh.
- OQ-FE-03 Final permission identifier format and nav mapping.
- OQ-FE-04 Leave/attendance status enum values and display labels (i18n?).
- OQ-FE-05 Internationalization: UI copy language (product is Indonesian; documentation is English per D-013).
- OQ-FE-06 Approved data-fetching/state library and E2E framework.
- OQ-FE-07 Whether Manager has any web attendance view in MVP (SRS says team attendance is not MVP; [[PERMISSION-MATRIX]] marks it open/deferred).
- OQ-FE-08 Company Admin as approver? ([[PERMISSION-MATRIX]] open question.)
- OQ-FE-09 Company-settings endpoint shape, field set, and whether it is one resource or several (M-16; SA).
- OQ-FE-10 Exact split of Cuti between web (MVP §5 lists "pengajuan dan approval") and the mobile ESS form, and whether employees submit leave on web in the demo.

## Related documents

- [[AGENTS]]
- [[ORCHESTRATOR]]
- [[INDEX]]
- [[DECISION-REGISTER]]
- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[SYSTEM-ARCHITECTURE]]
- [[AUTHENTICATION-ARCHITECTURE]]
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
