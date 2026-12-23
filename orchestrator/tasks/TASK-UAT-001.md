---
id: TASK-UAT-001
type: task
status: in_progress
owner: orchestrator
created: 2026-12-23
updated: 2026-12-23
priority: high
tags: [hris, task, uat, cross-platform, acceptance]
---

# TASK-UAT-001 — Correlated Cross-Platform Acceptance

## Objective
Record the correlated Web → Android → Web → Android scenario for one provisioned
employee identity on the disposable `neo_hris_e2e` database.

## Execution environment
- Launcher: `scripts/start-local-acceptance.ps1` (see `DEVELOPMENT.md`).
- The launcher was verified: DB guard, PostgreSQL, API on 3001, Web on 3000,
  device `RRGL20F4L9Z` with `adb reverse tcp:3001 tcp:3001`, exit 0.
- Do **not** reseed while the scenario is active.

## Scenario identity
| Field | Value |
|---|---|
| Tenant ID | TBD |
| Employee ID | TBD |
| User ID | TBD |
| Manager ID | TBD |
| Work location ID | TBD |
| Employee number | TBD |
| Account email | TBD |
| Current step | 1 (not started) |

## Step record
| # | Step | Result | Evidence / next action |
|---|---|---|---|
| 1 | HR/Company Admin logs in via Web | NOT RUN | Start the launcher, open http://localhost:3000 |
| 2 | Configure work location + attendance policy via Web | NOT RUN | Settings → work location |
| 3 | Create employee via Web | NOT RUN | Employees → create |
| 4 | Assign manager + work location | NOT RUN | Employee detail → edit |
| 5 | Provision employee account via Web | NOT RUN | Employee detail → create account |
| 6 | New employee logs in via Android | NOT RUN | Use the provisioned email |
| 7 | Forced password change via Android | NOT RUN | |
| 8 | Clock in/out via Android | NOT RUN | Use the assigned work location |
| 9 | HR verifies attendance via Web | NOT RUN | Attendance page |
| 10 | Leave request via Android | NOT RUN | |
| 11 | Approve exact request via Web | NOT RUN | Manager/HR |
| 12 | Employee sees status/balance via Android | NOT RUN | |
| 13 | Correlated DB projection/ledger/audit verification | NOT RUN | Read-only SQL by the recorded IDs |

Previous evidence with the `demo` fixture accounts is **not** part of this
correlated scenario.

## Founder commands
```powershell
# From the repository root, with .env configured (no secrets printed)
.\scripts\start-local-acceptance.ps1
# Optional, only when a fresh fixture is explicitly wanted:
.\scripts\start-local-acceptance.ps1 -Reseed
# Stop only launcher-owned processes:
.\scripts\start-local-acceptance.ps1 -Stop
```

## Focused QA backlog (static-review findings, not reproduced)
- **F-11:** a delayed logout completion may clear a newer login session because
  final cleanup is not epoch-guarded.
- **F-12:** provider disposal during an active secure-storage write, and
  controller recreation, are not fully covered by the current disposal test.
- **F-13:** login may persist tokens before a subsequent `/auth/me` failure
  leaves `AuthState` unauthenticated.

## Resolved during acceptance
- **F-20 (RESOLVED 2026-12-23):** `next build`/`next start` inherited
  `NODE_ENV=development` from the root `.env`, so Next.js 15.5.31 failed while
  prerendering `/404` and `/500` with
  `<Html> should not be imported outside of pages/_document`. The launcher now
  scopes `NODE_ENV=production` to Web build/start and restores the previous
  value; the API keeps its `.env` environment. Verified: Web build exit 0,
  `/login` HTTP 200, parent `NODE_ENV` restored to `development`, API health 200.

## Launcher verification (2026-12-23)
| Check | Result |
|---|---|
| Non-designated database rejection | PASS (exit 2) |
| Unknown occupied-port rejection | PASS (exit 7; occupant not terminated) |
| Stale/reused PID protection | PASS (tampered process not terminated) |
| PostgreSQL readiness | PASS |
| API/Web startup and readiness | PASS |
| Actual disposable database identity | PASS (`neo_hris_e2e`, active API connection observed) |
| Android device selection | PASS (`RRGL20F4L9Z`) |
| ADB reverse verification | PASS (`tcp:3001 tcp:3001`) |
| Current-source APK build + install | PASS (app remains installed) |
| Default startup preserves fixture | PASS (no reseed performed) |
| Explicit reseed | NOT RUN (deliberately preserved the acceptance fixture; F-06 guard tested separately) |
| Safe shutdown | PASS (launcher-owned API/Web stopped, ports free) |

## Acceptance status
No business step is accepted yet. Next required action: founder runs the
launcher in a persistent terminal and logs in through the Web application.
