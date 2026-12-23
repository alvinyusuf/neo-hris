---
id: TASK-UAT-001
type: task
status: done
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
| Tenant ID | 00000000-0000-4000-8000-000000000001 |
| Employee ID | 15a087ab-5de6-4f3a-b8b1-65f1e8a968e8 |
| User ID | ed3fc20d-c56d-45a0-91cd-31dc22e29298 |
| Manager ID | 00000000-0000-4000-8000-000000000003 (Demo Manager, employee ID) |
| Work location ID | 00000000-0000-4000-8000-000000000002 (Demo HQ) |
| Employee number | UAT-001-20261223 |
| Employee contact email | uat001.20261223@demo.test |
| Account email | uat001.20261223@demo.test |
| Leave request ID | c5fc3a98-1c20-4217-8801-71711131f58e |
| Current step | Complete (13/13 PASS) |

## Step record
| # | Step | Result | Evidence / next action |
|---|---|---|---|
| 1 | HR/Company Admin logs in via Web | PASS | 2026-12-23: Chromium submitted the demo tenant administrator login at /login and displayed the Karyawan heading at /employees. Launcher verified the API connection to neo_hris_e2e. |
| 2 | Configure work location + attendance policy via Web | PASS | 2026-12-23: Chromium edited both coordinates and the GPS radius for Demo HQ in Settings on neo_hris_e2e. Both PATCH requests returned 200. A fresh page load confirmed the persisted values. The demo coordinates and original 100 m radius were then saved through the same forms and verified after reload. |
| 3 | Create employee via Web | PASS | 2026-12-23: Chromium submitted the employee form after searching for the unused NIP. POST returned 201. Verified contact email in the list and the same employee ID, name and NIP on the reloaded detail page. Read-only SQL confirmed the NIP and tenant in neo_hris_e2e. |
| 4 | Assign manager + work location | PASS | 2026-12-23: In Chromium, searched by scenario NIP, opened the matching employee detail and saved Demo Manager and Demo HQ. The live PATCH returned 200 with both expected IDs on neo_hris_e2e. Reloading the detail page confirmed both selections for the same employee. |
| 5 | Provision employee account via Web | PASS | Chromium as HR Admin submitted the form, received HTTP 201 with must_change_password=true, and displayed Tertaut. Read-only SQL confirmed the linked EMPLOYEE account and flag in neo_hris_e2e. |
| 6 | New employee logs in via Android | PASS | Initial run stayed on Masuk with “A password change is required.” After the Flutter fix, the rebuilt APK on physical device RRGL20F4L9Z accepted the scenario account and displayed Ubah password and the mandatory-change message. Flutter tests passed 14/14. |
| 7 | Forced password change via Android | PASS | Submitted the mandatory change on physical device RRGL20F4L9Z. The app opened Beranda and displayed “Halo, Karyawan Uji UAT Satu” and the clock-in/out controls. |
| 8 | Clock in/out via Android | PASS | Submitted clock-in and clock-out from Beranda on physical device RRGL20F4L9Z. Read-only SQL on neo_hris_e2e verified one IN and one OUT event, both GPS, for the scenario employee and the assigned Demo HQ location. |
| 9 | HR verifies attendance via Web | PASS | Chromium as HR Admin opened Kehadiran. Matched both rendered event rows to the scenario employee and Demo HQ using the API response, and verified the rendered daily first clock-in and last clock-out. The tables do not display employee identity. |
| 10 | Leave request via Android | PASS | Physical Android submitted Annual Leave for 2026-12-24. The app showed the submission confirmation, 1 working day with PENDING status, and 11 available days. Read-only SQL confirmed the request ID and status for the scenario employee. |
| 11 | Approve exact request via Web | PASS | Chromium as Demo Manager matched the recorded pending request ID, clicked Setujui, and received HTTP 200 for that request. The Web row displayed APPROVED after reload. |
| 12 | Employee sees status/balance via Android | PASS | Reopened Cuti on the physical Android device. The 2026-12-24 request showed APPROVED for 1 working day and Annual Leave 2026 showed 11 days available. Available days were already 11 while the request was pending. |
| 13 | Correlated DB projection/ledger/audit verification | PASS | Read-only SQL on neo_hris_e2e matched the 2026-12-23 daily projection to one GPS IN and one GPS OUT at Demo HQ. The approved request matched Demo Manager and the ledger entries PENDING +1, PENDING −1, USED +1. Balance was 12 entitlement, 1 used, 0 pending, 11 available. Audit contained submission and approval for the same request, and the approval actor matched the deciding manager. |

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
2026-12-23: All 13 steps passed. The correlated Web–Android acceptance scenario is complete.
