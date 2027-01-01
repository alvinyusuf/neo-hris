---
id: TASK-UX-004
type: task
status: review
owner: orchestrator
created: 2027-01-01
updated: 2027-01-01
priority: medium
tags: [neora, nds, web, dashboard, task]
---

# TASK-UX-004 — Neora Web Dashboard Redesign

## Objective

Implemented the founder-authorized Web Dashboard and shared application shell using the approved Neora Design System. UX-04A–E technical verification is complete. UX-04F is in REVIEW with founder visual acceptance PENDING.

## Context and source documents

From a clean checkout, fetch confirmed `origin/main` at `cc8471f0ed3b06a7ba22a1cb99f35ee46040fafa`. This is the merge of [PR #7](https://github.com/alvinyusuf/neo-hris/pull/7), closing [[TASK-UX-003]]. Exact-SHA post-merge [CI 52978158559](https://github.com/alvinyusuf/neo-hris/actions/runs/52978158559) succeeded. Local main remained at its previously recorded ancestor `0acb38e8627b2d75a4e292a967d03c31ff457207`, 16 commits behind with no local divergence. The feature branch was absent locally and remotely. Created `feat/neora-web-dashboard-redesign` from the verified remote main commit.

## Scope and exclusions

UX-04A–E covers shell and Dashboard presentation, approved NDS components, responsive behavior and technical verification. Existing page interiors, routes, session flows, roles, backend and Mobile remain in scope only for parity verification. D-059–D-068, D-070 and D-071 apply. UX-04F is founder visual review of the running application.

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

## Progress log

- 2027-01-01: Verified integration baseline, inventoried scope, and implemented shell and Dashboard.

## Final report

- **Regression.** Final uninterrupted production-snapshot Web Playwright run 17/17 PASS. The unchanged 13 cases also passed on the first run. Two initial new-case assertions required an alert locator scoped to main and a longer bound for cold detail-route compilation. All four focused cases subsequently passed on dev and in the final full production run. Forced-password coverage uses an intercepted restricted principal and verifies the UI redirect and hidden navigation, with no password mutation.
- **Backend parity evidence.** Existing Dashboard API E2E 5/5 PASS on a separate disposable `neo_hris_test`. Employee access, tenant context and tenant integrity E2E 25/25 PASS on a second isolated database. Fixtures were synthetic and prepared with the CI insert-only flow. No development database was used.
- **Static and production.** TypeScript, ESLint, the Web production build, Git whitespace and NDS Playwright 8/8 PASS. Production `/nds-playground` returned 404. The Web package has no separate unit suite.
- **Rendered accessibility.** Chromium checked 1440, 1280, 768, 390 and 320 CSS px. The grid rendered 4/4/2/1 columns at the first four widths and reflowed at 320 with 200% text. Verified focus, active navigation and menu Escape, skip link, 44 px target, reduced-motion token, accessible names and loading/error semantics. Sampled metric label and value contrast 7.58:1 and 17.79:1. Active navigation text and focus contrast 15.87:1 and 6.70:1. D-071 keeps actual screen-reader verification NOT RUN for Final QA.
- **Review.** Independent reviewer found no Critical, High or Medium issues. Resolved and re-reviewed one Low focus attempt on a hidden mobile trigger after viewport changes. UI/UX review inspected all 11 rendered screenshots and found no blocking layout or interaction issue.
- **Existing narrow layouts.** An exact main vs. candidate Chromium comparison at 390 CSS px measured the same 432 px document width on Employees, 468 px on Settings and 510 px during Attendance loading. Attendance returned to 390 px in the empty state. These inherited page-interior limitations remain outside this scope. Dashboard reflow passed.
- **Preview and evidence.** [QA Dashboard](http://127.0.0.1:3300/dashboard) runs against isolated API port 3301. From repository root, `& .\.local-acceptance\ux004\start-qa.ps1 -Reuse` starts or reuses the verified local preview with Docker Desktop running. Chromium evidence is in `.local-acceptance/ux004/` and covers four viewport screenshots, mobile navigation, keyboard focus, narrow 200% text, loading, valid zero, request failure and reload recovery. Loading/zero/failure simulations are test-only; normal values come from the QA API.
- **Protected scope.** Existing auth/session API, business and permission logic, token values, original brand assets, backend, schemas, Flutter, CI and manifests are unchanged. No staging or integration has occurred.

## Change history

| Date | Change | Author |
|---|---|---|
| 2027-01-01 | Created the founder-authorized task and recorded implementation, parity and runtime evidence. | orchestrator |

## Related documents

[[NEORA-UX-PARITY-PLAN]] · [[NEORA-DESIGN-SYSTEM-FOUNDATION]] · [[DECISION-REGISTER]]
