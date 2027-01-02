---
id: TASK-UX-004
type: task
status: done
owner: orchestrator
created: 2027-01-01
updated: 2027-01-02
priority: medium
tags: [neora, nds, web, dashboard, task]
---

# TASK-UX-004 — Full Web Experience Redesign

## Founder visual acceptance

On 2027-01-02, the founder approved the current local Web redesign preview at UX-04F. D-072 records the decision. Final verification started from feature HEAD `4d9a1fd5be361eace61262b73e2e468715135bb8`.

## Web layout revision

Commit `19bedd3` adds a sticky app shell with scrollable navigation and menu/close icons at narrow widths. The Select picker adds extra page space only at widths up to `55rem`. Verification for this commit is unrecorded.

The shared DateInput uses an Indonesian Monday-first calendar for leave dates, joining date and holidays. Native date fields retain ISO form values, keyboard input and required validation. Browsers without popover support use native controls. Chromium with synthetic data covered all three forms, month navigation, leap day and reset. The 11 Playwright tests, lint and typecheck passed. The final spacing adjustment was verified on the holiday form. Live API submission remains unverified.

The shared Web Select covers employee status filtering, manager, work location, employment status and leave type. Supporting browsers center the selection vertically and open a rounded picker below the field. The page scrolls to make room on small screens. Chromium verified pointer and keyboard opening, selection and Escape at 1100 x 680, 320 x 700, 320 x 350 and 390 x 520. Other browsers retain the system list. Chromium at 320 and 1100 CSS pixels verified status keyboard selection, Escape, long leave options and form values with synthetic data. Typecheck and lint passed.

The founder requested softer corners across Web. See [[NEORA-DESIGN-TOKENS#Palet Web per 2027-01-02]] for the revised radius scale. Chromium verified computed radii and horizontal fit on Dashboard and Login at 1280, 390 and 320 CSS pixels with a synthetic session.

The founder requested a full layout and interaction redesign using the existing palette. The shell now collapses navigation on narrow screens. Dashboard presents headcount above attendance and pending leave. The dial shows late arrivals within recorded attendance. Employee creation uses a dismissible dialog. Settings retain input between categories. Login, password change, employee detail, leave and attendance use the revised layout.

Chromium on http://localhost:3000 verified the eight routes with synthetic data. Dashboard widths were 320, 390, 768, 1280 and 1440 CSS pixels, including a 320 px check with doubled text. The first NDS run hit a Next.js JSON parsing error on login. The single-worker rerun passed 10/10. Typecheck, lint and 71 solid contrast checks passed. Review found a pending dialog dismissal issue. The fix passed a delayed-response check with Escape. Live backend regression and founder acceptance were pending at this checkpoint.

## Web palette

The founder requested neutral surfaces with selective royal blue actions and selection. See [[NEORA-DESIGN-TOKENS#Palet Web per 2027-01-02]]. Shared web controls, navigation, login, metrics and status styling use the revised mapping. Logo exports, mobile, permissions and product flows are unchanged.

On 2027-01-02, 71 solid contrast checks and 10 Playwright tests under `playwright.nds.config.ts` passed. Web typecheck and lint passed. The dashboard color test used mocked API responses. Independent review found no high or critical issue. The file input tint was corrected. This checkpoint preceded live API regression and the founder decision.

## Objective

Verify the approved full Web redesign and preserve functional parity. See the founder decision above and the final verification record for current technical status.

## Context and source documents

From a clean checkout, fetch confirmed `origin/main` at `cc8471f0ed3b06a7ba22a1cb99f35ee46040fafa`. This is the merge of [PR #7](https://github.com/alvinyusuf/neo-hris/pull/7), closing [[TASK-UX-003]]. Exact-SHA post-merge [CI 52978158559](https://github.com/alvinyusuf/neo-hris/actions/runs/52978158559) succeeded. Local main remained at its previously recorded ancestor `0acb38e8627b2d75a4e292a967d03c31ff457207`, 16 commits behind with no local divergence. The feature branch was absent locally and remotely. Created `feat/neora-web-dashboard-redesign` from the verified remote main commit.

## Implementation scope

The initial UX-04A–E increment covered the Application Shell and Dashboard. Founder-directed follow-ups expanded presentation to the full existing Web interface: Login, Change Password, Employee List, Employee Detail, Attendance, Leave, Settings, and shared Web components. The implementation uses Tailwind CSS, shadcn/ui primitives, Lucide icons, shared DateInput and Select controls, and the Web-specific color mapping and radius scale in [[NEORA-DESIGN-TOKENS]]. D-072 records the approved visual baseline. Existing routes, API contracts, role restrictions, tenant isolation, and D-058 govern functional parity. Mobile follows its existing design baseline. D-070 and D-071 apply.

## Dependencies

[[TASK-UX-001]] and [[TASK-UX-002]] define the accepted parity baselines. Use [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]], [[NEORA-WEB-REDESIGN-CONSTRAINTS]], [[NEORA-DESIGN-TOKENS]], [[NEORA-COMPONENT-CATALOG]], and [[NEORA-DESIGN-VALIDATION]] for design and verification. Manual NDS-V03 remains NOT RUN and assigned to Final QA under D-071.

## Delegation

| Agent | Responsibility | Expected output |
|---|---|---|
| Orchestrator | Baseline, Dashboard implementation, integration, evidence and continuity | Candidate and founder handoff |
| Scope specialist | PM, BA and SA inventory | Parity, boundaries and dependencies |
| Shell FE | Authenticated layout and reusable presentation | Responsive shell |
| QA | Isolated fixtures and regression | Browser, runtime and API evidence |
| Reviewer | Independent read-only review | Severity findings and disposition |

## Acceptance criteria and implementation inventory

| Parity | Source owner and behavior | Implemented presentation |
|---|---|---|
| WEB-PAR-003 | `app/(app)/layout.tsx` and `lib/api.ts` bootstrap from principal or refresh cookie, redirect unauthenticated sessions and offer existing temporary-session recovery | Keep bootstrap, redirect, retry and principal handling in the authenticated layout |
| WEB-PAR-004 | Authenticated layout filters five destinations using current literal permissions and shows employee name or role | C05/C13/C15 sidebar, active route and detail context, one inline narrow-width disclosure, approved brand, account header and skip link |
| WEB-PAR-005 | Authenticated layout suppresses destinations during mandatory password change and redirects to current change-password page | Reuse shell with no navigation destinations during the restricted flow |
| WEB-PAR-006 | Authenticated layout calls current logout, preserves pending/error and redirects on success | Reuse C01 Button and expose current failure feedback |
| WEB-PAR-007 | `app/(app)/dashboard/page.tsx` gates GET `/dashboard/summary` by principal and existing permission, cancels on unmount, retains tenant/user key and differentiates loading, error, denied and four valid zero values | C14 page header; C04 Metric Cards; C08/C09/C10/C11 feedback and C15 responsive grid. No additional data or actions |
| WEB-PAR-001–002, 008–021 | Public redirect and login, plus existing authenticated route, form, list and permission behavior | Shared layout only for authenticated pages; prior parity IDs, gaps, QA BLOCKED and Mobile NOT RUN dispositions remain applicable |

## Files expected to change

Authenticated Web layout, Dashboard, related presentation CSS and NDS shell and header components; focused Dashboard E2E assertions; task, roadmap, index, and orchestrator memory.

## Verification plan

Run existing and focused tests against loopback QA fixtures, inspect actual Dashboard rendering at 1440/1280/768/390/320 CSS px and 200% text, verify production playground HTTP 404 and obtain independent review.

## Decisions and assumptions

Use an inline navigation disclosure at narrow widths with a single set of links. Keep supported recovery flows. Controlled Demo RC and release prerequisites remain in effect.

The founder requested a new visual pass and authorized shadcn/ui. The revision uses vendored shadcn Button, Card and Input, Lucide icons and Tailwind utilities with the approved NDS palette. Tailwind Preflight is omitted to preserve legacy controls and layout semantics. The visual revision covers Dashboard, the authenticated shell, Login and shared Web styles. Existing routes, requests, permissions, fields and side effects retain their previous behavior.

## Progress log

- 2027-01-01: Verified integration baseline, inventoried scope, and implemented shell and Dashboard.

## Final verification

GitHub and the local checkout agreed on base `cc8471f0ed3b06a7ba22a1cb99f35ee46040fafa` and feature HEAD `4d9a1fd5be361eace61262b73e2e468715135bb8`. The GitHub comparison showed nine commits ahead, zero behind and 49 changed files. The branch PR search returned no results. The working tree was clean at entry.

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | PASS with pnpm 12.9.1 after granting access to the local package store. |
| `pnpm --filter @neo-hris/web typecheck` | PASS on the working copy with the responsive fixes. |
| `pnpm --filter @neo-hris/web lint` | PASS on the working copy. The first attempt hit the Node version shim, and the rerun used the installed Node 24.24.0 executable on PATH. |
| `pnpm --filter @neo-hris/web build` | PASS on the corrected working copy from clean Next.js output with the loopback QA API URL. Two pre-clean test failures requested stale development chunks. The clean build had no such manifest references and the same test cases passed. |
| `pnpm --filter @neo-hris/web test:e2e` | 18/18 PASS on the clean production build and fresh isolated database, including the new live mandatory-password case. No data-mutating cases excluded. The earlier 17/17 run preceded the authentication correction. An earlier run of the new test used an ambiguous date label. The test now finds the exact input label. |
| `pnpm --filter @neo-hris/api test:e2e` | 19 suites and 167/167 tests PASS using an independent isolated database. API source and schema are identical on the tested branch and base. |
| `pnpm --filter @neo-hris/web exec playwright test --config=playwright.nds.config.ts --workers=1` | 11/11 PASS, including the calendar interaction and two date helper checks, with `NEXT_PUBLIC_API_URL=http://127.0.0.1:3100/api/v1` for the suite's intercepted responses. First run was 9/11 with a different API origin and authentication-dependent cases redirected to login. |
| `node --test apps/web/nds-tests/contrast.test.mjs` | 8/8 groups PASS. The responsive corrections do not change color tokens. |
| `curl.exe -s -o NUL -w '%{http_code}' http://127.0.0.1:3300/nds-playground` | HTTP 404 on the final production build. |
| `git diff --check cc8471f...HEAD` and `git diff --check` | PASS. |

Each disposable PostgreSQL database started empty with the CI fixture identity, applied 14 migrations using `pnpm --filter @neo-hris/api exec prisma migrate deploy --schema prisma/schema.prisma`, and ran `pnpm --filter @neo-hris/api seed:demo --insert-only`. The API build passed with the existing generated Prisma client. A regenerate attempt hit Windows EPERM replacing the engine DLL. The existing client worked with all 167 backend tests. The test runs used separate databases for backend and each full Web rerun.

Independent review found a High process-ownership issue and two Medium launcher issues. The launcher now refuses occupied ports, validates the local development database target before launch, checks child liveness during readiness, and cleans up only its own failed startup. QA used independent containers and did not invoke the development launcher. PowerShell parser and independent static re-review passed.

A live provisioned-account probe exposed a pre-existing Web failure. Login succeeded, then `GET /auth/me` returned the established `403 AUTH_PASSWORD_CHANGE_REQUIRED` response and the login page stopped before navigation. The Web client now represents only that exact response as a restricted session with no identity or permissions. The layout suppresses protected route content and navigation while allowing password change and logout. Independent re-review passed. The API contract and permissions are unchanged. A live browser probe completed provisioning and password change, and the authenticated suite now includes a dedicated regression case.

The final live Chromium overflow probe covered Dashboard, Employees, Attendance and Settings at 1440, 1280, 768, 390 and 320 CSS px, plus 320 px with 200% root text. Employee creation and Attendance panel headings initially caused document overflow with doubled text. Allowing their text to wrap resolved both. All 24 corrected samples stayed within the viewport, with the shell sticky in all 20 width samples. Existing local scroll regions remain available. The final Web suite also covered the Dashboard navigation toggle and keyboard behavior. D-071 keeps manual screen-reader verification NOT RUN in Final QA.

The dependency diff is limited to Web tooling and UI dependencies plus the lockfile. The frozen install accepted the lockfile. API, Mobile, shared package, CI and original brand asset paths have no branch changes. The production route guard and HTTP check cover the NDS playground entry point.

### Parity evidence

| IDs | Evidence at final verification |
|---|---|
| WEB-PAR-001–006 | Production Playwright covered root entry, login errors/success, authenticated reload, refresh recovery, role menus, restricted login and password change, and logout. The new restricted case uses a real provisioned account and a direct protected-route visit. A separate refresh test intercepts response delivery to exercise an outage. |
| WEB-PAR-007 | Live Dashboard metrics and leave-driven updates passed. Forced loading, zero, error and recovery states used controlled responses. |
| WEB-PAR-008–011 | Live employee list, status filter, creation with ISO joining date, detail and manager/location/status edit passed. For D-058 the manager saw their own list entry, did not see the synthetic direct report in the directory, and could open the direct-report detail by URL. |
| WEB-PAR-012–014 | Live HR-only provisioning, emergency contact creation/list and attendance passed. A synthetic clock-in was visible in both real API-backed Attendance tables. The separate projection test intercepts presentation data. API E2E covers contact deletion and role/tenant restrictions. |
| WEB-PAR-015–018 | Employee/Manager read, leave type and dates, submission, approval, rejection and own pending cancellation passed against the QA API. Existing approved-cancellation policy dispositions remain in the parity matrix. |
| WEB-PAR-019–021 | Live company settings persistence, category state retention, work-location policy update and holiday add/delete passed. Backend suites cover work-location validation and tenant scope. |

The supplemental loopback probe ran as `node .local-acceptance/ux004/final-live.cjs`. Chromium submitted calendar-selected employee joining, leave start/end and holiday dates from an America/Los_Angeles browser context. The date strings matched the ISO request bodies, including leap days. Keyboard date selection and month navigation passed. Chromium also verified narrow Select keyboard opening, Escape and focus, and real form submissions for manager, location, employment status and leave type. Existing native required and disabled semantics are inherited from the HTML controls and form state. Firefox verified native date entry with Popover support disabled and native Select values and required behavior without Chromium's customized picker. Historical evidence and QA catalogue dispositions remain in [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]].

### Closure

**DONE.** Founder visual approval is APPROVED under D-072. The corrected Web candidate passed clean-build verification and independent re-review with no unresolved Critical or High finding. It is ready for founder-controlled integration. Manual NDS-V03 remains NOT RUN in Final QA. Existing QA BLOCKED, Mobile NOT RUN, Controlled Demo RC classification and production-readiness prerequisites retain their recorded dispositions. Android ESS Redesign follows Web integration and separate founder authorization.

## Historical verification

- **Regression.** Final uninterrupted production-snapshot Web Playwright run 17/17 PASS. The unchanged 13 cases also passed on the first run. Two initial new-case assertions required an alert locator scoped to main and a longer bound for cold detail-route compilation. All four focused cases subsequently passed on dev and in the final full production run. Forced-password coverage uses an intercepted restricted principal and verifies the UI redirect and hidden navigation, with no password mutation.
- **Backend parity evidence.** Existing Dashboard API E2E 5/5 PASS on a separate disposable `neo_hris_test`. Employee access, tenant context and tenant integrity E2E 25/25 PASS on a second isolated database. Fixtures were synthetic and prepared with the CI insert-only flow. No development database was used.
- **Static and production.** TypeScript, ESLint, the Web production build, Git whitespace and NDS Playwright 8/8 PASS. Production `/nds-playground` returned 404. The Web package has no separate unit suite.
- **Rendered accessibility.** Chromium checked 1440, 1280, 768, 390 and 320 CSS px. The grid rendered 4/4/2/1 columns at the first four widths and reflowed at 320 with 200% text. Verified focus, active navigation and menu Escape, skip link, 44 px target, reduced-motion token, accessible names and loading/error semantics. Sampled metric label and value contrast 7.58:1 and 17.79:1. Active navigation text and focus contrast 15.87:1 and 6.70:1. D-071 keeps actual screen-reader verification NOT RUN for Final QA.
- **Review.** Independent reviewer found no Critical, High or Medium issues. Resolved and re-reviewed one Low focus attempt on a hidden mobile trigger after viewport changes. UI/UX review inspected all 11 rendered screenshots and found no blocking layout or interaction issue.
- **Existing narrow layouts.** An exact main vs. candidate Chromium comparison at 390 CSS px measured the same 432 px document width on Employees, 468 px on Settings and 510 px during Attendance loading. Attendance returned to 390 px in the empty state. These inherited page-interior limitations remain outside this scope. Dashboard reflow passed.
- **Preview and evidence.** [QA Dashboard](http://127.0.0.1:3300/dashboard) runs against isolated API port 3301. From repository root, `& .\.local-acceptance\ux004\start-qa.ps1 -Reuse` starts or reuses the verified local preview with Docker Desktop running. Chromium evidence is in `.local-acceptance/ux004/` and covers four viewport screenshots, mobile navigation, keyboard focus, narrow 200% text, loading, valid zero, request failure and reload recovery. Loading/zero/failure simulations are test-only; normal values come from the QA API.
- **Protected scope.** Existing auth/session API, business and permission logic, token values, original brand assets, backend, schemas, Flutter, CI and manifests are unchanged. No staging or integration has occurred.

### Visual refinement verification

The shadcn/ui refinement passed 11/11 focused authenticated Web checks and 8/8 NDS checks after the local QA preview was rebuilt with a fresh Next.js cache. The final production build passed and the playground returned HTTP 404. Chromium confirmed compiled Tailwind utilities and Login reflow at 1440 and 390 CSS px. Current screenshots are in `.local-acceptance/ux004-refinement/`. The two data-mutating Web cases were excluded from this focused rerun to preserve the retained QA fixture. This checkpoint preceded founder visual acceptance.

Founder follow-up adds a desktop sidebar toggle and tighter metric-card spacing. The desktop preference lasts for the mounted shell, the mobile disclosure remains independent, and navigation stays permission-filtered.

The founder then requested a complete Web visual redesign. The new presentation covers the Dashboard, authenticated shell, Login, Employees and detail, Attendance, Leave, Settings, and Change Password. It uses the existing shadcn/ui primitives and the established Neora palette. The navy sidebar is a focused navigation surface inside the existing light theme.

The redesign passed 17/17 Web E2E tests on a production build with a fresh isolated QA database, including leave submission and approval. NDS Chromium passed 8/8 and the production playground returned HTTP 404. Desktop and mobile captures are in `.local-acceptance/ux004-web-redesign/`. Independent review found no Critical, High or Medium findings. The Low finding for keyboard access to the Settings location table was corrected after the full run by naming the scroll region and including it in the tab order.

### Modern minimal redesign follow-up

The Web redesign uses the original Neora palette and logo assets, a light navigation rail, a split Login, and a single Dashboard summary surface. Employee directory and detail, Attendance, Leave, Settings, and Change Password use the revised workspace layouts. The Flutter app is outside this Web increment.

TypeScript and NDS Playwright (8/8) passed. Chromium smoke checks rendered all eight routes at 1440, 390 and 320 CSS px with synthetic API responses. Mobile keyboard navigation and the mandatory password redirect passed. Captures are local under the Web package's test results. Reviewer found no Critical or High issues in the inspected code. Backend-integrated end-to-end and manual screen-reader verification were not rerun for this pass. This checkpoint preceded founder visual acceptance.

### Logo navigation follow-up

Founder requested removal of the authenticated top header and dedicated sidebar toggle. The Neora logo toggles the sidebar at desktop and narrow widths. Account identity and logout sit in the sidebar, with logout available during mandatory password change. TypeScript and a Chromium smoke check with synthetic API responses passed for header removal, logo toggle, mobile keyboard focus and Escape, 390/320 CSS px reflow, and restricted logout visibility.

### Tailwind and shadcn Web migration

All Web application routes, the authenticated shell and the NDS playground now use Tailwind utilities and shared shadcn/ui primitives. Native tables and select controls keep their existing form semantics. CSS Modules were removed. The Tailwind theme and the original Neora design tokens remain in CSS.

TypeScript, Git whitespace and NDS Playwright (8/8) passed. Chromium smoke checks rendered all eight user-facing routes with synthetic API responses at 1440, 1280, 768, 390 and 320 CSS px. The Dashboard grid and compact sidebar logo, navigation and logout were checked. Independent code review found no Critical, High or Medium issues. The Dashboard numeric typography finding was corrected and the metric format regression passed on rerun. Full live-API E2E and manual screen-reader checks were not rerun.

## Change history

| Date | Change | Author |
|---|---|---|
| 2027-01-02 | Reconciled the full Web scope and recorded final verification and D-072. | orchestrator |
| 2027-01-02 | Recorded the responsive shell and Select picker follow-up from `19bedd3`. | orchestrator |
| 2027-01-02 | Recorded shared calendar behavior and verification. | orchestrator |
| 2027-01-02 | Recorded Web dropdown styling, positioning and browser verification. | orchestrator |
| 2027-01-02 | Recorded the Web corner radius refinement. | orchestrator |
| 2027-01-02 | Recorded the UX-04 web palette, full layout revision and verification. | orchestrator |
| 2027-01-01 | Created the founder-authorized task and recorded implementation, parity and runtime evidence. | orchestrator |
| 2027-01-01 | Recorded the founder-requested visual refinement and shadcn/ui adoption. | orchestrator |
| 2027-01-02 | Verified the shadcn/ui refinement and restored the local QA preview. | orchestrator |
| 2027-01-02 | Added desktop sidebar hide/restore and Dashboard spacing polish. | orchestrator |
| 2027-01-02 | Recorded the founder-requested redesign of the full Web interface. | orchestrator |
| 2027-01-02 | Recorded the modern minimal visual pass and Chromium verification. | orchestrator |
| 2027-01-02 | Recorded the removal of the Web top header and logo navigation control. | orchestrator |
| 2027-01-02 | Recorded Tailwind migration and regression evidence. | orchestrator |

## Related documents

[[NEORA-UX-PARITY-PLAN]] · [[NEORA-DESIGN-SYSTEM-FOUNDATION]] · [[DECISION-REGISTER]]
