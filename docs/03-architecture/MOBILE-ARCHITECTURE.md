---
id: ARCH-MOBILE-001
type: system-design
status: draft
owner: mobile-engineer
created: 2026-12-17
updated: 2026-12-30
tags: [hris, mobile, flutter, ess, architecture]
---

# Mobile Architecture — Flutter Employee Self-Service (ESS)

> Engineering document (English, D-013). This describes the Flutter/Dart ESS app owned by the `mobile-engineer` agent (D-010). It is not an implementation contract for anything still marked TODO; API-dependent details not yet fixed in the OpenAPI document remain TODO.

## 1. Context and scope

### 1.1 Purpose
Define the architecture of the Neora mobile ESS app so the MVP demo journey can run on a real device ([[HRIS-MVP-demo]] §2) on a foundation that can grow into the commercial product.

### 1.2 Product context
- The mobile app is **Employee-only** self-service. The web app (Next.js) serves HR Admin, Manager, Company Admin, and administrative flows ([[HRIS-MVP-demo]] §5). Responsibilities are not mixed (D-010).
- MVP mobile pages ([[HRIS-MVP-demo]] §5): Login, Home (clock in/out button), Attendance history, Leave (balance, form, status), Profile.
- ESS is an interface over the ATT, LEV, and EMP modules; it owns no business rules ([[HRIS-basic-knowledge]] §11).

### 1.3 In scope (this document)
- Flutter project structure, state management, navigation, dependency injection.
- API client strategy against OpenAPI.
- Authentication/token storage and refresh on mobile.
- GPS/attendance UX and permission handling.
- Screen inventory and per-screen states.
- Mobile testing approach.

### 1.4 Out of scope
- Backend, database, and API implementation (owned by `be`/`sa`).
- Next.js web app (owned by `fe`).
- Business requirements and rules (owned by `ba`, approved via [[DECISION-REGISTER]]).
- Manager/HR approval flows on mobile (not in MVP; approval happens on web).
- Push notifications, document access, profile-change requests (deferred per [[HRIS-MVP-demo]] §3).

## 2. Requirements and constraints

### 2.1 Driving decisions and requirements
| Ref | Requirement | Impact on mobile |
|---|---|---|
| D-006 | Attendance policy: GPS radius, accuracy quality gate, online-only, server-authoritative timezone/lateness, idempotency key | App captures GPS + accuracy, sends an idempotency key, performs no radius/lateness computation itself |
| D-008 | Hybrid short-lived access JWT + rotating refresh token; secure storage for Flutter | Access token in memory (15 min), refresh token in platform secure storage (7-day sliding, 30-day absolute session cap) |
| D-009 | Tenant from authenticated principal only | App never sends or stores a tenant identifier |
| D-011 | HTTPS mandatory for GPS testing on physical devices | Dev/test against an HTTPS endpoint; no cleartext for device testing |
| D-014 | Admin reset forces password change at next login | App must support a forced-change-password state |
| D-015 | Managers access direct reports only | Not applicable to Employee-only app; noted for completeness |
| D-017 | Admin reset uses an admin-supplied temporary password; server returns 204 and never returns/logs plaintext | App never receives or displays a temporary password; it only reacts to the forced-change state |
| D-019 | Login uses company code + email + password; company code optional when email is unique, required when ambiguous | Login screen accepts an optional company code; no tenant id is sent or stored |
| D-022 | Password policy: minimum 12 characters, passphrases allowed, no mandatory composition rules | Client-side validation mirrors the policy for UX only; no composition hints |
| D-023 | Location retention 90 days demo default, configurable server-side | App does not persist precise coordinates beyond the in-flight request |
| D-032 | ADR-004 SYS defaults approved as the MVP baseline: 15-minute access token, 7-day sliding refresh with a 30-second grace, 30-day absolute session cap, platform secure storage | Matches §8.1–8.2; the app reads `expires_in` and never hardcodes lifetimes |
| D-033 | Raw IP addresses are not persisted; a privacy-preserving hash is used where needed | App keeps no IP-based state and never persists or logs raw IPs; only tokens are stored, in secure storage (§8.6, §9) |
| D-013 | Engineering documentation in English | This document |

Functional behavior references: [[SRS-ATTENDANCE]], [[SRS-LEAVE]], [[PERMISSION-MATRIX]].

### 2.2 Hard constraints
- Flutter and Dart only. No TypeScript sharing with the backend; contracts cross the boundary via OpenAPI ([[HRIS-basic-knowledge]] §9).
- No business rules in the app. Radius, accuracy threshold, grace period, timezone, lateness, leave balance and working-day math are all computed server-side (D-006, D-007).
- Online-only attendance; no offline queue (D-006, [[SRS-ATTENDANCE]] EX-ATT-06).
- Tokens only in platform secure storage; never in shared preferences (D-008).
- No logging of precise location, credentials, tokens, or unnecessary personal data ([[SECURITY-DESIGN]] §2).
- All numeric policy values are configurable server-side and never hardcoded in the app.
- No tenant identifier is ever stored or sent. A company code may be entered at login for tenant resolution (D-019), but it is not persisted as tenant context.
- The app never displays a temporary password. Admin reset is handled entirely by the server (D-017); the app only handles the forced-change state.
- Password UX follows D-022: minimum 12 characters, passphrases supported, no composition hints. The server remains authoritative.

## 3. Component/module boundaries

### 3.1 Recommended project structure
Feature-first with a layered core, so each feature owns its data/domain/presentation slices:

```
lib/
  main.dart
  app/                      # App widget, router, theme, bootstrap
  core/
    config/                 # Environment/base URL, build flavors
    network/                # Dio setup, interceptors, generated client wiring
    auth/                   # Session, token storage, refresh coordinator
    error/                  # Failure types, error mapping
    location/               # GPS wrapper, permission gateway
    secure_storage/         # Keychain / Keystore abstraction
    logging/               # Privacy-safe logging facade
    widgets/                # Shared UI primitives (states, buttons)
  features/
    auth/
      data/                 # Remote data source, DTOs, repository impl
      domain/               # Entities, repository interface, use cases
      presentation/         # Screens, widgets, controllers/providers
    home/
    attendance/
    leave/
    profile/
```

Rules:
- `presentation` depends on `domain`; `domain` depends on nothing framework-specific; `data` implements `domain` repository interfaces.
- Features do not import each other's `data`/`presentation`; cross-feature sharing goes through `core` or a documented domain contract.
- Business rules are not implemented in any layer; the domain layer only models the app's own state transitions (e.g. submitting → submitted).

### 3.2 State management (recommendation + alternatives)
**Recommendation: Riverpod** (with its code-generation variant if the team adopts it).
- Rationale: compile-safe dependency injection and scoping, testable providers, good async-state handling (`AsyncValue` maps naturally to loading/error/success), no `BuildContext` coupling.
- Alternatives considered:
  - **BLoC** (`flutter_bloc`): strong event/state traceability; more boilerplate per feature.
  - **Provider / ChangeNotifier**: minimal; weaker async and test ergonomics at scale.
  - **ValueNotifier / setState only**: acceptable for trivial widgets, not for cross-screen session/attendance state.
- Recommendation is provisional until scaffolding begins; the choice is a team decision, not a founder decision, and can be revisited before implementation.

### 3.3 Navigation
**Recommendation: `go_router`** with declarative routes and redirect-based auth gating.
- Auth gate redirects between unauthenticated, forced-password-change, and authenticated shells.
- Deep-link/deferred features are out of MVP; keep the route table minimal.
- Alternative: Navigator 2.0 hand-rolled (more control, more code) or `auto_route` (code-gen heavy).

### 3.4 Dependency injection
- **Recommendation:** use Riverpod providers as the DI mechanism (one mechanism, fewer moving parts).
- Alternative for teams without Riverpod: `get_it` + `injectable`. Do not combine two DI systems.

### 3.5 State and interaction model per feature
Each feature exposes: an immutable UI state (loading, empty, error, success, plus feature-specific substates), a controller/notifier that calls use cases, and a screen that renders state. Controllers never compute business outcomes.

## 4. Runtime flow

### 4.1 App bootstrap
1. Load `SecureStorage` to check for a refresh token. No tenant identifier is loaded or cached.
2. If none → unauthenticated → Login.
3. If present → attempt silent refresh (see §8.2). On success → authenticated. Terminal refresh rejection clears local session and routes to Login. On `503 AUTH_REFRESH_UNAVAILABLE`, preserve stored credentials and surface a transient failure with an explicit retry path.
4. If the server signals a forced password change (D-014/D-017) → forced-change screen before the authenticated shell.

### 4.1a Login flow
1. Employee enters email, password, and (when the client requires or the employee knows it) an optional company code (D-019). The company code is used only for this request and is not persisted.
2. App submits the login request; field names follow [[API-CONTRACT]] §4 and the `LoginRequest` schema in `openapi.yaml`: `email`, `password`, and the optional `company_code`.
3. On success the access token is kept in memory and the refresh token is written to secure storage; the app then routes to the forced-change screen or the ESS shell based on the server response (e.g. `must_change_password`).
4. On failure the app shows a generic credential message. It does not reveal whether the account, company code, or tenant exists (D-019, [[AUTHENTICATION-ARCHITECTURE]] §4.3).
5. The app never stores a company code or tenant id after login.

### 4.2 Clock-in / clock-out flow (Home)
1. Employee taps Clock in/out.
2. App requests location permission (§13) and a high-accuracy fix.
3. App generates an idempotency key (UUID v4) for this attempt and sends it in the `Idempotency-Key` header ([[API-CONTRACT]] §9).
4. App sends the attendance event: type (IN/OUT), coordinates, accuracy, idempotency key. Request fields per [[API-CONTRACT]] §4 (`latitude`, `longitude`, `accuracy_m`); exact schema remains subject to the OpenAPI document.
5. Server validates auth, radius, accuracy quality gate, idempotency, schedule/timezone, and returns the authoritative result.
6. App renders success (event recorded) or the mapped error (§6.2).

The app does **not** compute distance, compare accuracy to the threshold, determine lateness, or decide timezone. It reports raw GPS data and displays the server's decision. The configured 100 m radius, the independent 50 m accuracy quality gate (which never extends the radius), the 15-minute grace period, and timezone/lateness are all server-side (D-006).

### 4.3 Leave submission flow
1. Employee opens Leave → sees balance (server-provided). The available balance already reflects pending reservations (D-018) as computed by the server.
2. Fills form (leave type, start date, end date) → submits.
3. Server computes working days, validates balance/overlap, reserves pending balance, and stores the request.
4. App shows the returned status; status/balance lists refresh from the server.

No client-side balance, reservation, or working-day calculation. Approved-leave cancellation remains an HR/Admin action on the web app (D-024); the mobile app only displays the resulting status and balance.

## 5. Data flow

```
Screen (presentation)
  -> Controller / Notifier
    -> Use case (domain)
      -> Repository interface (domain)
        <- Repository impl (data) -> RemoteDataSource -> generated API client -> HTTPS
```

- DTOs from the generated client are mapped to domain entities in `data`; UI never depends on generated transport types directly.
- Server responses are the single source of truth. The app keeps only enough local state to render (no local attendance or balance ledger).
- Cached data is limited to what improves UX (e.g. last-known profile); it is never used to decide attendance or leave outcomes.

## 6. API interactions

### 6.1 Client strategy
- **Generate the Dart client from the OpenAPI document** where practical ([[API-CONTRACT]] §2, [[HRIS-basic-knowledge]] §9). Recommended toolchain: `dio` for transport plus an OpenAPI generator producing Dart models/clients; exact generator/version pinned at scaffolding (TODO).
- The generated client lives in an isolated location (e.g. `packages/` or a generated folder) and is not hand-edited.
- Regeneration is part of the contract-change checklist ([[API-CONTRACT]] §4). A contract change requires coordinated regeneration for web and mobile.
- Base URL is environment-configured (dev/hosted demo) via build flavors; never hardcoded to a tenant.

### 6.2 Error mapping
The app maps the API error envelope (RFC 9457 Problem Details with a `code` extension) into UI-facing failure types. The canonical registry is [[API-CONTRACT]] §7; the app must use those codes exactly and must not invent codes. M-03 is closed on the mobile side: the non-canonical `UNAUTHENTICATED` and `FORBIDDEN` codes are not handled, and `TENANT_CONTEXT_FORBIDDEN` remains distinct. An unknown or missing `code` falls back to the generic treatment by HTTP status rather than being guessed.

Mobile-relevant canonical codes and their UI treatment:

| Code (API-CONTRACT §7) | HTTP | Mobile UI treatment |
|---|---|---|
| `AUTH_UNAUTHENTICATED` | 401 | Attempt one refresh. Terminal refresh rejection clears session and routes to Login. |
| `AUTH_REFRESH_UNAVAILABLE` | 503 | Preserve local credentials and surface a transient error. Explicit retry can start a new single-flight refresh. |
| `AUTH_INVALID_CREDENTIALS` | 401 | Generic credential message on Login (no tenant/account disclosure) |
| `AUTH_TOKEN_EXPIRED` | 401 | Single refresh-and-retry; no retry loop |
| `AUTH_TOKEN_REUSED` | 401 | Clear secure storage and in-memory token → Login (reuse outside the grace window forces logout) |
| `AUTH_SESSION_REVOKED` | 401 | Clear session → Login (logout, admin reset, password change in another session family, or admin revocation) |
| `AUTH_ACCOUNT_DISABLED` | 403 | Account-disabled message; no retry. Shown only after valid credentials; an invalid credential still gets the generic 401 |
| `AUTH_PASSWORD_CHANGE_REQUIRED` | 403 | Route to the forced-change screen; block the ESS shell |
| `AUTH_RATE_LIMITED` | 429 | Show retry guidance (honor any `Retry-After`); no automatic retry storm |
| `AUTH_PASSWORD_POLICY` | 400 | Inline password-policy error on the change-password screen |
| `AUTH_FORBIDDEN` | 403 | Message; no retry loop |
| `NOT_FOUND` | 404 | Not-found/empty state |
| `TENANT_CONTEXT_FORBIDDEN` | 400 | Should not occur (the app never sends tenant context); log the defect category and show a generic error |
| `VALIDATION_FAILED` | 422 | Inline field errors from `errors[]` |
| `CONFLICT` | 409 | Conflict message with refresh |
| `ATT_EMPLOYEE_INVALID` | 422 | Configuration/employee message |
| `ATT_CONFIG_MISSING` | 422 | Configuration message; retry not useful |
| `ATT_PERMISSION_DENIED` | 422 | Permission guidance + retry after granting (§13) |
| `ATT_OUT_OF_RADIUS` | 422 | Out-of-radius message; retry allowed |
| `ATT_LOW_ACCURACY` | 422 | Poor-accuracy hint; retry allowed (§13) |
| `ATT_IMMUTABLE` | 405/409 | Not user-triggerable in ESS; generic error |
| `LEV_INVALID_RANGE` | 422 | Inline date-range error |
| `LEV_NO_WORKING_DAY` | 422 | Inline message |
| `LEV_HALF_DAY_UNSUPPORTED` | 422 | Inline message (D-016) |
| `LEV_INSUFFICIENT_BALANCE` | 422 | Inline balance error |
| `LEV_OVERLAP` | 422 | Inline overlap error |
| `LEV_INVALID_STATE` | 409 | Refresh the request status |
| `LEV_NOT_FOUND` | 404 | Not-found/empty state |

Notes:
- `ATT_OFFLINE` is a client-side condition, not an HTTP response: the app detects no connectivity and shows the online-only notice without calling the server ([[API-CONTRACT]] §7, EX-ATT-06).
- A duplicate clock submission is not an error: the server replays the original result (`Idempotent-Replayed: true`), and the app treats it as success ([[API-CONTRACT]] §7, §9).
- The SRS still labels some codes `proposed`; where an SRS code is absent from the registry it is not used until the contract adds it.

| Category | Source | UI treatment |
|---|---|---|
| Validation / business rejection | 4xx with code | Inline message, retry allowed |
| Auth expired | 401 | Attempt refresh; on failure → Login |
| Forbidden | 403 | Message; no retry loop |
| Offline / network | Dio error | Online-only notice; retry |
| Server error | 5xx | Generic error + retry |
| Unknown | fallback | Generic error, no raw payload shown to user |

### 6.3 Endpoints
The MVP endpoint index is in [[API-CONTRACT]] §3 (e.g. `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/change-password`, `/attendance/clock-in`, `/attendance/clock-out`, `/attendance/events`, `/attendance/days`, `/leave/balances`, `/leave/requests`). Request/response schemas, fields, and status enums remain **TODO** in `openapi.yaml`; the app must not assume shapes beyond the documented contract.

## 7. Failure handling

- **Offline:** attendance is online-only; show an explicit online-only message and do not queue (D-006, EX-ATT-06).
- **Token expiry:** refresh-and-retry once via an interceptor; a second 401 clears the session.
- **Idempotency:** reuse the same idempotency key on retry of the same logical clock action to avoid duplicates (D-006, AC-ATT-005); generate a new key for a genuinely new action.
- **Partial/unknown states:** after an ambiguous network failure on a clock action, the app refreshes attendance state from the server rather than assuming success or failure.
- **No silent failures:** every failure path renders a state; the app never swallows errors.

## 8. Security and tenant isolation

### 8.1 Token storage (D-008)
- **Access token:** held in memory only (in the auth session provider); never persisted. SYS default lifetime is **15 minutes**; the app honors the server's `expires_in` rather than hardcoding it.
- **Refresh token:** stored in platform secure storage. SYS default is a **7-day sliding** refresh lifetime with a **30-day absolute session cap**, both enforced server-side.
  - iOS: Keychain with `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`.
  - Android: Keystore-backed encrypted storage (e.g. `EncryptedSharedPreferences`/encrypted file via `flutter_secure_storage`).
- **Never** use `shared_preferences` (or any plaintext store) for tokens, credentials, or personal data.
- Store the returned immediate successor on successful refresh. Eligible grace recovery returns that same credential; reuse outside grace revokes the affected family (D-008/D-057).
- Logout clears both the in-memory access token and the persisted refresh token.

### 8.2 Refresh flow
- A **single-flight** refresh coordinator on the client: concurrent 401s await the same refresh future; only one refresh request is in flight.
- The server allows a **30-second grace window** for a concurrent/concurrent-retry refresh and returns the **successor** token instead of flagging reuse. Outside that grace window, presenting an already-rotated token is treated as reuse and **logs the user out** (`AUTH_TOKEN_REUSED`).
- On refresh success, update the in-memory access token and persist the rotated refresh token.
- On refresh failure (`AUTH_UNAUTHENTICATED`, `AUTH_TOKEN_REUSED`, `AUTH_SESSION_REVOKED`), clear secure storage and route to Login. No retry loop.
- Mobile sends the refresh token in the request body (`RefreshRequest.refresh_token`) or the secure header defined by the contract. CSRF is a web-cookie concern (AUTH-OQ-07) and does not apply to the Flutter client, which has no cookie handling.

### 8.3 Logout
- Logout calls the documented `POST /auth/logout` endpoint ([[API-CONTRACT]] §3), then clears the in-memory access token and deletes the refresh token from secure storage, and routes to Login. If the call fails, the app still clears local state.
- Server-side revocation is a backend concern; local clearing is not optional.

### 8.4 Forced password change (D-014, D-017)
- The server signals a forced change through `must_change_password` in the login response and/or `AUTH_PASSWORD_CHANGE_REQUIRED` (403) on protected endpoints ([[API-CONTRACT]] §7, `openapi.yaml`).
- The app shows a forced-change screen and **blocks the ESS shell** until `POST /auth/change-password` succeeds; only change-password and logout are available in that state.
- The app **never displays or receives a temporary password**: admin reset is server-side and returns 204 (D-017). The administrator communicates the temporary password out-of-band.
- Password UX (D-022): minimum 12 characters, passphrases supported, no composition hints. Client validation is UX only; the server is authoritative (`AUTH_PASSWORD_POLICY`).
- After the app's **own** successful password change it keeps its current session family (D-034): it does not clear the in-memory access token or the stored refresh token, and does not route to Login. `AUTH_SESSION_REVOKED` applies only when the change (or an admin reset/revocation) happened in another session family or by admin action.

### 8.5 Tenant isolation and login resolution (D-009, D-019)
- The app never sets or sends a tenant identifier. Tenant context comes solely from the authenticated principal on the server. No tenant id is stored client-side.
- Login may include an optional company code to resolve the tenant (D-019). The company code is request-scoped only: it is not persisted and is not tenant context. Authentication errors do not disclose tenant existence or membership.

### 8.6 Privacy
- No logging of coordinates, tokens, passwords, or personal data. A privacy-safe logging facade drops/redacts sensitive fields.
- Location is requested only for the clock action, not continuously in the background.
- Precise coordinates are not persisted locally beyond the in-flight request; location retention (90-day demo default, configurable) is enforced server-side (D-023).
- No raw IP addresses are persisted or logged (D-033). The app keeps no IP-based state; any diagnostic metadata is redacted or privacy-preserving. Only tokens are stored, and only in platform secure storage.

## 9. Observability

- Minimal, privacy-safe diagnostics: structured logs for app events (screen opened, request outcome category) without payloads containing location or tokens.
- Crash/error reporting (if adopted) must scrub location, tokens, and personal data before sending; a vendor choice is TODO and requires no founder approval only if it has no recurring cost.
- Do not capture raw IP addresses in logs or crash reports (D-033); redact or hash any network metadata and never include PII.
- No analytics that capture precise location.

## 10. Alternatives and trade-offs

| Area | Recommendation | Alternative | Trade-off |
|---|---|---|---|
| State management | Riverpod | BLoC | Riverpod: less boilerplate, strong DI; BLoC: more explicit events, more code |
| Navigation | go_router | auto_route / Navigator 2.0 | go_router: declarative + redirect; auto_route: code-gen; raw: maximal control |
| DI | Riverpod providers | get_it + injectable | One mechanism vs. two libraries |
| API client | Generated from OpenAPI | Hand-written Dio client | Generated: contract fidelity, regeneration cost; hand-written: flexible, drift risk |
| Localization | Indonesian-first with i18n scaffolding | English-only | Product UI is Indonesian; engineering docs English (D-013) |

## 11. Rollout/migration

- No app exists yet; this is greenfield scaffolding (no migration).
- Phased delivery aligned to [[HRIS-MVP-demo]] §7:
  1. Project scaffold, flavors, secure storage, API client generation pipeline.
  2. Auth (login, refresh, forced change, logout).
  3. Home clock in/out with GPS.
  4. Attendance history.
  5. Leave balance/form/status.
  6. Profile.
  7. Device testing on a physical phone over HTTPS (D-011) across the full demo journey.
- Scaffolding and code generation require explicit founder approval before implementation begins.

## 12. Screen inventory and states

Each screen implements loading, empty, error, and success states (plus feature substates). Exact copy and components are defined at implementation.

| Screen | Purpose | Loading | Empty | Error | Success / other |
|---|---|---|---|---|---|
| Login | Authenticate (email, password, optional company code) | Submitting | — | Generic credential error, network | Authenticated → shell / forced change |
| Forced password change (D-014) | Set a new password | Submitting | — | Policy violation (min 12), mismatch, network | Changed → shell |
| Home | Clock in/out + today summary | Fetching today | No events today | Clock error, permission denied, low accuracy, out of radius, offline | Clocked-in / clocked-out states |
| Attendance history | Personal history list | Fetching | No records | Load error, auth error | List of days/events |
| Leave balance | Available balances | Fetching | No entitlement | Load error | Balance per type |
| Leave form | Submit request | Submitting | No leave types | Validation errors (balance, overlap, range), network | Submitted (PENDING) |
| Leave status | Requests and decisions | Fetching | No requests | Load error | Status list (proposed enums: PENDING/APPROVED/REJECTED/CANCELLED per SRS) |
| Profile | Employee profile | Fetching | — | Load error | Profile details |

Status enum values shown to the user come from the server contract (TODO) and are not invented client-side. The PENDING/APPROVED/REJECTED/CANCELLED set is from [[SRS-LEAVE]] §9.1 and remains `proposed` until the API contract finalizes it.

## 13. GPS and attendance behavior (D-006)

- **Permissions:** request location permission at the point of the clock action; handle `denied`, `deniedForever`, and `whileInUse` states. If denied, the app explains why clock-in cannot proceed and offers a link to settings ([[SRS-ATTENDANCE]] EX-ATT-02); it does not fabricate coordinates. The server may also return `ATT_PERMISSION_DENIED` ([[API-CONTRACT]] §7).
- **Accuracy:** request a high-accuracy fix; report the achieved accuracy to the server. The server applies the accuracy quality gate (`ATT_LOW_ACCURACY`); the app does not compare against the threshold and must not "extend" the radius.
- **Server authority:** the 100 m radius, the independent 50 m accuracy quality gate, the 15-minute grace period, timezone, schedule, and lateness are decided server-side. The app displays results, never computes them, and never hardcodes these values.
- **Online-only:** no location fix or event is queued offline.
- **UX for poor accuracy:** show a "move to open sky / retry" hint and let the user retry; the final accept/reject decision is the server's (OQ-ATT-02 remains open on exact UX).
- **No background tracking:** location is captured only during an explicit clock action.
- **No local retention:** precise coordinates are not persisted beyond the in-flight request (D-023).

## 14. Testing

| Layer | Scope | Tooling |
|---|---|---|
| Unit | Controllers/notifiers, error mapping, secure-storage abstraction, GPS gateway with fakes | `flutter_test` |
| Widget | Each screen's loading/empty/error/success states; form validation display | `flutter_test`, golden tests optional |
| Integration | Auth → home → clock → leave flows against a mocked/generated client | `integration_test` |
| Device | Real GPS permission grant/deny/forever-deny, accuracy variation, HTTPS endpoint | Physical device (D-011) |

- Physical-device testing over HTTPS is mandatory for GPS (D-011).
- Use synthetic data only ([[TEST-STRATEGY]] §5).
- Test evidence (command, environment, result) is reported honestly per [[TEST-STRATEGY]] §6.
- Cross-tenant and authorization negatives are enforced server-side; mobile tests verify the app never sends tenant context and handles 401/403 correctly.

## 15. Risks and open items

- **API contract still `proposed`:** [[API-CONTRACT]] indexes endpoints and error codes, and `openapi.yaml` is the design baseline; request/response schemas may still change. Mobile code must not assume shapes beyond what is documented. M-03 (auth error vocabulary) is closed on the mobile side against the canonical registry.
- **Token lifetimes (AUTH-OQ-02):** the SYS defaults are 15-minute access, 7-day sliding refresh, and a 30-day absolute session cap; they are server-enforced and may be tuned. The app reads `expires_in` and never hardcodes them.
- **Rate-limit policy:** `AUTH_RATE_LIMITED` (429) is handled with retry guidance, but thresholds and the exact `Retry-After` format remain server-side/open (KI-002); the app performs no automatic retry storm.
- **GPS accuracy UX (OQ-ATT-02):** precise retry/messaging behavior is open.
- **Location retention (D-023):** retention is decided (90-day demo default, configurable, server-side); the app's privacy copy still needs final wording.
- **Fake-location detection (OQ-ATT-06):** not in MVP; the app does not attempt it.
- **Base URL / self-hosted server addressing:** company-code login is approved (D-019); choosing a server address is a product-vision item, not MVP. The demo uses a configured base URL.
- **State management final choice:** recommendation is provisional pending scaffolding.
- **Dependency versions:** pinned at scaffolding; not specified here.

## Related documents
- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[PERMISSION-MATRIX]]
- [[API-CONTRACT]]
- [[AUTHENTICATION-ARCHITECTURE]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[SECURITY-DESIGN]]
- [[SYSTEM-ARCHITECTURE]]
- [[DATABASE-DESIGN]]
- [[TEST-STRATEGY]]
- [[DECISION-CLOSURE-PLAN]]
- [[DECISION-REGISTER]]
- [[DOCUMENTATION-STANDARDS]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-17 | Initial Flutter ESS mobile architecture from approved decisions (D-006, D-008, D-009, D-010, D-011, D-013, D-014). API-dependent details marked TODO. | mobile-engineer |
| 2026-12-17 | Reconciled D-017–D-024: company-code login (D-019), no tenant id, forced-change without temporary-password display (D-017), password-policy UX (D-022), location retention (D-023), pending leave reservation (D-018); aligned errors to the [[API-CONTRACT]] §7 registry; clarified server-owned radius/accuracy/grace/timezone. Status remains `draft`. | mobile-engineer |
| 2026-12-18 | Closed M-03 on mobile: replaced `UNAUTHENTICATED`/`FORBIDDEN` with `AUTH_UNAUTHENTICATED`/`AUTH_FORBIDDEN`, kept `TENANT_CONTEXT_FORBIDDEN`, added generic unknown-code fallback. Confirmed `company_code` in the OpenAPI `LoginRequest` and removed its TODO. Recorded SYS session parameters (15-min access, 7-day sliding refresh, 30-day absolute cap), platform secure-storage accessibility, single-flight refresh with a 30-second server grace, inactive-account and rate-limit behavior, mobile CSRF scope, and forced-change shell blocking. Updated open items. | mobile-engineer |
| 2026-12-18 | Reviewed founder decisions D-029–D-033. D-029 (Employee provisioning) and D-031 (Manager detail-only) are web/admin concerns with no mobile behavior change; the app remains Employee-only. D-032 confirmed the ADR-004 token/session defaults already reflected in §8. Added IP-privacy guidance (D-033) to §2.1, §8.6, and §9. | mobile-engineer |
| 2026-12-18 | Fixed L-5 under D-034: clarified the `AUTH_SESSION_REVOKED` parenthetical to "(logout, admin reset, password change in another session family, or admin revocation)", and documented in §8.4 that the app keeps its current session family after its own successful password change (no local session clear). | mobile-engineer |
| 2026-12-29 | Documented transient AUTH_REFRESH_UNAVAILABLE handling for refresh retries and session restore. | mobile-engineer |
| 2026-12-30 | Updated product display name under D-059. | orchestrator |
