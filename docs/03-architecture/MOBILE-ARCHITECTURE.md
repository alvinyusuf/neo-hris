---
id: ARCH-MOBILE-001
type: system-design
status: draft
owner: mobile-engineer
created: 2026-12-17
updated: 2026-12-17
tags: [hris, mobile, flutter, ess, architecture]
---

# Mobile Architecture — Flutter Employee Self-Service (ESS)

> Engineering document (English, D-013). This describes the Flutter/Dart ESS app owned by the `mobile-engineer` agent (D-010). It is not an implementation contract for anything still marked TODO; API-dependent details stay TODO until the OpenAPI document is published.

## 1. Context and scope

### 1.1 Purpose
Define the architecture of the Neoprism HRIS mobile ESS app so the MVP demo journey can run on a real device ([[HRIS-MVP-demo]] §2) on a foundation that can grow into the commercial product.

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
| D-008 | Hybrid short-lived access JWT + rotating refresh token; secure storage for Flutter | Access token in memory, refresh token in platform secure storage |
| D-009 | Tenant from authenticated principal only | App never sends or stores a tenant identifier |
| D-011 | HTTPS mandatory for GPS testing on physical devices | Dev/test against an HTTPS endpoint; no cleartext for device testing |
| D-014 | Admin reset forces password change at next login | App must support a forced-change-password state |
| D-015 | Managers access direct reports only | Not applicable to Employee-only app; noted for completeness |
| D-013 | Engineering documentation in English | This document |

Functional behavior references: [[SRS-ATTENDANCE]], [[SRS-LEAVE]], [[PERMISSION-MATRIX]].

### 2.2 Hard constraints
- Flutter and Dart only. No TypeScript sharing with the backend; contracts cross the boundary via OpenAPI ([[HRIS-basic-knowledge]] §9).
- No business rules in the app. Radius, accuracy threshold, grace period, timezone, lateness, leave balance and working-day math are all computed server-side (D-006, D-007).
- Online-only attendance; no offline queue (D-006, [[SRS-ATTENDANCE]] EX-ATT-06).
- Tokens only in platform secure storage; never in shared preferences (D-008).
- No logging of precise location, credentials, tokens, or unnecessary personal data ([[SECURITY-DESIGN]] §2).
- All numeric policy values are configurable server-side and never hardcoded in the app.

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
1. Load `SecureStorage` to check for a refresh token.
2. If none → unauthenticated → Login.
3. If present → attempt silent refresh (see §8). On success → authenticated; on failure → clear and go to Login.
4. If the server signals a forced password change (D-014) → forced-change screen before the authenticated shell.

### 4.2 Clock-in / clock-out flow (Home)
1. Employee taps Clock in/out.
2. App requests location permission (§5) and a high-accuracy fix.
3. App generates an idempotency key (UUID v4) for this attempt.
4. App sends the attendance event: type (IN/OUT), coordinates, accuracy, idempotency key — **field names TODO until OpenAPI**.
5. Server validates auth, radius, accuracy, idempotency, schedule/timezone, and returns the authoritative result.
6. App renders success (event recorded) or the mapped error (§6.2).

The app does **not** compute distance, compare accuracy to the threshold, determine lateness, or decide timezone. It reports raw GPS data and displays the server's decision.

### 4.3 Leave submission flow
1. Employee opens Leave → sees balance (server-provided).
2. Fills form (leave type, start date, end date) → submits.
3. Server computes working days, validates balance/overlap, and stores the request.
4. App shows the returned status; status/balance lists refresh from the server.

No client-side balance or working-day calculation.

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
The app maps the API's error envelope into UI-facing failure types. Error codes are **owned by [[API-CONTRACT]]** and are TODO until finalized; the SRS proposes codes such as `ATT_OUT_OF_RADIUS`, `ATT_LOW_ACCURACY`, `ATT_PERMISSION_DENIED`, `LEV_INSUFFICIENT_BALANCE`, `LEV_OVERLAP` ([[SRS-ATTENDANCE]] §11, [[SRS-LEAVE]] §11) — treat as proposed, not final.

| Category | Source | UI treatment |
|---|---|---|
| Validation / business rejection | 4xx with code | Inline message, retry allowed |
| Auth expired | 401 | Attempt refresh; on failure → Login |
| Forbidden | 403 | Message; no retry loop |
| Offline / network | Dio error | Online-only notice; retry |
| Server error | 5xx | Generic error + retry |
| Unknown | fallback | Generic error, no raw payload shown to user |

### 6.3 Endpoints
All endpoint paths, request/response fields, and status enums are **TODO** pending the published OpenAPI document. The app must not assume any endpoint shape before then.

## 7. Failure handling

- **Offline:** attendance is online-only; show an explicit online-only message and do not queue (D-006, EX-ATT-06).
- **Token expiry:** refresh-and-retry once via an interceptor; a second 401 clears the session.
- **Idempotency:** reuse the same idempotency key on retry of the same logical clock action to avoid duplicates (D-006, AC-ATT-005); generate a new key for a genuinely new action.
- **Partial/unknown states:** after an ambiguous network failure on a clock action, the app refreshes attendance state from the server rather than assuming success or failure.
- **No silent failures:** every failure path renders a state; the app never swallows errors.

## 8. Security and tenant isolation

### 8.1 Token storage (D-008)
- **Access token:** held in memory only (in the auth session provider); never persisted.
- **Refresh token:** stored in platform secure storage (`flutter_secure_storage` backed by iOS Keychain and Android Keystore/EncryptedSharedPreferences).
- **Never** use `shared_preferences` (or any plaintext store) for tokens, credentials, or personal data.
- Rotating refresh means the stored token is replaced on every successful refresh; server-side reuse detection invalidates the session on replay (D-008).

### 8.2 Refresh flow
- A single-flight refresh coordinator prevents concurrent refreshes.
- On refresh success, update the in-memory access token and persist the rotated refresh token.
- On refresh failure (expired/revoked/reuse detected), clear secure storage and route to Login.

### 8.3 Logout
- Logout clears in-memory tokens and deletes the refresh token from secure storage, then routes to Login. Server-side revocation is a backend concern; the app calls the documented logout endpoint if provided (TODO until OpenAPI).

### 8.4 Forced password change (D-014)
- When the server indicates a temporary password must be changed, the app shows a forced-change screen and blocks access to the ESS shell until successful. Exact response signal is TODO until OpenAPI.

### 8.5 Tenant isolation (D-009)
- The app never sets or sends a tenant identifier. Tenant context comes solely from the authenticated principal on the server. No tenant id is stored client-side.

### 8.6 Privacy
- No logging of coordinates, tokens, passwords, or personal data. A privacy-safe logging facade drops/redacts sensitive fields.
- Location is requested only for the clock action, not continuously in the background.

## 9. Observability

- Minimal, privacy-safe diagnostics: structured logs for app events (screen opened, request outcome category) without payloads containing location or tokens.
- Crash/error reporting (if adopted) must scrub location, tokens, and personal data before sending; a vendor choice is TODO and requires no founder approval only if it has no recurring cost.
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
| Login | Authenticate | Submitting | — | Invalid credentials, network, locked | Authenticated → shell / forced change |
| Forced password change (D-014) | Change temporary password | Submitting | — | Weak/invalid/mismatch | Changed → shell |
| Home | Clock in/out + today summary | Fetching today | No events today | Clock error, permission denied, low accuracy, out of radius, offline | Clocked-in / clocked-out states |
| Attendance history | Personal history list | Fetching | No records | Load error, auth error | List of days/events |
| Leave balance | Available balances | Fetching | No entitlement | Load error | Balance per type |
| Leave form | Submit request | Submitting | No leave types | Validation errors (balance, overlap, range), network | Submitted (PENDING) |
| Leave status | Requests and decisions | Fetching | No requests | Load error | Status list (proposed enums: PENDING/APPROVED/REJECTED/CANCELLED per SRS) |
| Profile | Employee profile | Fetching | — | Load error | Profile details |

Status enum values shown to the user come from the server contract (TODO) and are not invented client-side. The PENDING/APPROVED/REJECTED/CANCELLED set is from [[SRS-LEAVE]] §9.1 and remains `proposed` until the API contract finalizes it.

## 13. GPS and attendance behavior (D-006)

- **Permissions:** request location permission at the point of the clock action; handle `denied`, `deniedForever`, and `whileInUse` states. If denied, clock-in is rejected with an explanatory message and a link to settings ([[SRS-ATTENDANCE]] EX-ATT-02).
- **Accuracy:** request a high-accuracy fix; report the achieved accuracy to the server. The server applies the accuracy quality gate; the app does not compare against the threshold and must not "extend" the radius.
- **Server authority:** radius, timezone, schedule, grace period, and lateness are decided server-side. The app displays results, never computes them.
- **Online-only:** no location fix or event is queued offline.
- **UX for poor accuracy:** show a "move to open sky / retry" hint and let the user retry; the final accept/reject decision is the server's (OQ-ATT-02 remains open on exact UX).
- **No background tracking:** location is captured only during an explicit clock action.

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

- **API contract not published:** all endpoints, fields, error codes, and status enums are TODO. Mobile implementation is blocked on the OpenAPI document.
- **Token refresh + reuse detection UX:** exact server signals for forced password change and revoked sessions are TODO.
- **GPS accuracy UX (OQ-ATT-02):** precise retry/messaging behavior is open.
- **Location retention (OQ-ATT-01):** affects privacy messaging in the app.
- **Fake-location detection (OQ-ATT-06):** not in MVP; the app does not attempt it.
- **Base URL / self-hosted server addressing:** company-code or server-address entry is a product-vision item, not MVP; the demo uses a configured base URL.
- **State management final choice:** recommendation is provisional pending scaffolding.
- **Dependency versions:** pinned at scaffolding; not specified here.

## Related documents
- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[PERMISSION-MATRIX]]
- [[API-CONTRACT]]
- [[SECURITY-DESIGN]]
- [[SYSTEM-ARCHITECTURE]]
- [[DATABASE-DESIGN]]
- [[TEST-STRATEGY]]
- [[DECISION-REGISTER]]
- [[DOCUMENTATION-STANDARDS]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-17 | Initial Flutter ESS mobile architecture from approved decisions (D-006, D-008, D-009, D-010, D-011, D-013, D-014). API-dependent details marked TODO. | mobile-engineer |
