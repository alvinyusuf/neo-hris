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
- Web screens for **Company Admin, HR Admin, Manager**, and the web-accessible parts of **Employee** self-service as allowed by the permission matrix.
- Data fetching, form handling, error presentation, and navigation.
- Frontend testing approach for the web.

### 1.3 Out of scope

- Flutter/ESS mobile screens, mobile GPS clock-in/out, mobile secure token storage (D-010, [[HRIS-basic-knowledge#11. Aplikasi Mobile (ESS)]]).
- Backend business rules, authorization decisions, and tenant resolution (backend is authoritative; see [[SYSTEM-ARCHITECTURE]], [[SECURITY-DESIGN]]).
- API endpoint definitions, DTO fields, error codes, and status enums (owned by SA in [[API-CONTRACT]] / OpenAPI). Marked **TODO** until published.
- Payroll and HR Administration (outside MVP).

### 1.4 MVP boundary

The web app serves the seven-step demo journey in [[HRIS-MVP-demo]] §2 where the actor is on web: HR Admin creates employee+account (step 1), HR Admin sees attendance (step 3), Manager approves leave (step 5), HR Admin sees dashboard (step 7). Employee steps 2, 4, 6 are mobile-first, but the web app still exposes the Employee self-service surfaces required by the permission matrix (own attendance history, own leave requests/balance) so the same permissions are usable on web.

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

### 2.3 Constraints from security and contracts

- Backend is the sole authority for authentication, authorization, tenant isolation, and business rules ([[AGENTS]] guardrails, [[SECURITY-DESIGN]]).
- Frontend permission checks are **usability only**: they hide/disable controls, they never substitute for backend enforcement.
- Do not log tokens, passwords, precise location, or unnecessary personal data in the browser ([[AGENTS]], [[SECURITY-DESIGN]]).
- API shapes, error envelope, and status values are not yet final. Anything depending on them is **TODO** here and must be reconciled with [[API-CONTRACT]].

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

1. **Login:** user submits credentials to the backend. Backend sets the refresh token as an `httpOnly`, `Secure`, `SameSite` cookie and returns a short-lived access token plus the principal (user, roles, permissions).
2. **Access token:** kept **in memory** (React context/store). Never in `localStorage`/`sessionStorage`.
3. **Authenticated requests:** API client attaches `Authorization: Bearer <access>`.
4. **Refresh:** on expiry/401, the client calls the refresh endpoint (cookie sent automatically) to obtain a new access token. The backend rotates the refresh token and detects reuse (D-008). On refresh failure, the session is cleared and the user is sent to login.
5. **Logout:** call the logout endpoint (revokes session) and clear in-memory state.
6. **Forced password change (D-014):** if the principal indicates a temporary password, redirect to the change-password screen and block the shell until changed.

CSRF note: because the refresh cookie is used for token refresh, the API must define CSRF protection (SameSite plus any token header). **TODO:** confirm the mechanism in [[API-CONTRACT]]/[[SECURITY-DESIGN]].

### 4.4 Guards

- **Middleware** (`middleware.ts`): coarse redirect. If no refresh cookie is present, redirect unauthenticated users to login; keep it free of business logic and heavy work (Edge runtime).
- **Layout guard** in `(app)/layout.tsx`: verifies the session (refresh/principal) and renders the shell or redirects.
- **Role/permission gating:** navigation and route-level UI gating by permission; the backend still enforces every request (D-005, D-009).
- No tenant selection in the UI; tenant is implicit in the principal (D-009).

### 4.5 Navigation model

- Nav items are declared with the permission they require; items are filtered by the principal's permission set.
- Sections mirror the MVP web pages ([[HRIS-MVP-demo]] §5): Dashboard, Karyawan (Employees), Organisasi (Organization), Kehadiran (Attendance), Cuti (Leave), Pengaturan (Settings).
- Manager sees approval-oriented leave views for direct reports; Company Admin sees settings/user administration. Exact item-to-permission mapping is finalized with [[API-CONTRACT]] and [[PERMISSION-MATRIX]].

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

A single mapper in `lib/api` converts the backend error envelope into a UI-friendly shape (field errors, form-level message, auth errors, not-found, forbidden). The exact envelope is defined by [[API-CONTRACT]] and is **TODO** here. Requirements:

- Distinguish 401 (re-auth), 403 (not permitted), 404 (not found / cross-tenant), 409/422 (business validation), 5xx (generic).
- Never surface raw stack traces or internal details.
- Never leak another tenant's existence through differentiated messages; follow the backend's contract.

## 6. API interactions

- The **OpenAPI document** maintained by the backend is the machine-readable contract ([[API-CONTRACT]] §1). The web client is typed from it where practical.
- This document does **not** define endpoints, request/response fields, status enums, or error codes. All such references are **TODO** until SA publishes them in [[API-CONTRACT]] / OpenAPI.
- MVP API domains the web consumes ([[API-CONTRACT]] §3): Authentication/users, Organization and employee, Attendance (web read/summary; clocking is mobile-first but permissions exist), Leave (submit/approve/cancel/balance), Dashboard.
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
| Login | All | TODO — auth endpoints |
| Forced change password (D-014) | All | TODO — auth endpoints |
| Dashboard (summary) | HR Admin, Company Admin | TODO — dashboard endpoints |
| Karyawan list / detail / form | HR Admin, Company Admin | TODO — employee endpoints |
| Organisasi (departments, positions, work locations) | Company Admin, HR Admin (per matrix) | TODO — organization endpoints |
| Kehadiran (attendance summary/read) | HR Admin, Company Admin | TODO — attendance read endpoints |
| Cuti: request + status + balance | Employee, (Manager read) | TODO — leave endpoints |
| Cuti: approval queue | Manager, HR Admin (fallback) | TODO — leave decide endpoints |
| Pengaturan (company settings, leave types, holidays) | Company Admin, HR Admin (per matrix) | TODO — settings endpoints |

Status values, fields, and permissions for each screen are **TODO** until [[API-CONTRACT]] and [[PERMISSION-MATRIX]] finalize them.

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

- OQ-FE-01 Exact auth endpoint shapes and whether server components can read the session.
- OQ-FE-02 CSRF strategy for cookie-based refresh.
- OQ-FE-03 Final permission identifier format and nav mapping.
- OQ-FE-04 Leave/attendance status enum values and display labels (i18n?).
- OQ-FE-05 Internationalization: UI copy language (product is Indonesian; documentation is English per D-013).
- OQ-FE-06 Approved data-fetching/state library and E2E framework.
- OQ-FE-07 Whether Manager has any web attendance view in MVP (SRS says team attendance is not MVP; [[PERMISSION-MATRIX]] marks it open/deferred).
- OQ-FE-08 Company Admin as approver? ([[PERMISSION-MATRIX]] open question.)

## Related documents

- [[AGENTS]]
- [[ORCHESTRATOR]]
- [[INDEX]]
- [[DECISION-REGISTER]]
- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[SYSTEM-ARCHITECTURE]]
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
