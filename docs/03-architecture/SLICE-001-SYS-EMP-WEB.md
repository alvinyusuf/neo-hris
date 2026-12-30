---
id: PLAN-SLICE-001
type: implementation-plan
status: approved
owner: orchestrator
created: 2026-12-18
updated: 2026-12-29
tags: [hris, implementation-plan, sys, emp, vertical-slice]
---

# Implementation Plan — Slice 1: SYS + EMP Identity on Web

## 1. Objective
Deliver the smallest end-to-end vertical slice that proves the architecture: a user signs in on the Next.js web app, receives a tenant-scoped session, passes permission checks, and manages employee identity through the NestJS API backed by PostgreSQL/Prisma, with audit records and cross-tenant negative tests.

This plan was approved as the first vertical slice (D-027) and the SYS defaults were approved as the MVP baseline (D-032). The Node scaffold ([[TASK-SCAF-001]]) is done; PostgreSQL availability ([[TASK-DB-001]]) is the current blocker.

## 2. Source requirements and design
- [[DECISION-REGISTER]]: D-002/D-003 confirmed; D-005/D-015 roles; D-008/D-009 auth/tenant; D-017–D-024; D-025–D-028; D-029–D-034.
- [[HRIS-MVP-demo]]: 7-step journey and MVP scope (this slice covers steps 1 and the employee part of 3).
- [[SRS-EMPLOYEE]], [[PERMISSION-MATRIX]].
- [[AUTHENTICATION-ARCHITECTURE]], [[TENANT-ISOLATION-ARCHITECTURE]], [[SECURITY-DESIGN]].
- [[DATABASE-DESIGN]] §4.4/§4.8, [[API-CONTRACT]] §3–§7, `openapi.yaml`.
- [[BACKEND-ARCHITECTURE]] §5.6/§8, [[FRONTEND-ARCHITECTURE]] §6.1.
- [[ADR-001-authentication-and-session]], [[ADR-002-tenant-isolation]], [[ADR-003-api-contract-conventions]], [[ADR-004-sys-security-parameters]].
- [[TEST-STRATEGY]].

## 3. Scope / exclusions
**In scope:** web login/logout/refresh, forced password change, admin reset; tenant context and permission guard; audit service; employee identity CRUD (no delete); employee list/detail/create/edit/status on web; PostgreSQL integration and security-negative tests.

**Out of scope:** Flutter mobile app, GPS attendance, leave, dashboard, payroll, HR administration, notifications, file upload, multi-level approval, RLS, production deployment.

## 4. Dependencies
- Founder approval of this slice and of the SYS defaults: satisfied by D-027 and D-032.
- Account creation authority (OQ-EMP-05) is resolved by D-029: `user:provision` (HR Admin, Employee role only); Company Admin retains `user:manage` on separate surfaces.
- EMP status transitions/rehire are deferred by D-030; Manager can list only their own record and read direct-report detail under D-031/D-058; self-service password-change scope is D-034.
- No dependency on Attendance or Leave.

**Concurrency note:** TASK-SYS-003 and TASK-SYS-004 both depend on SYS-002 and touch the SYS module. Run them sequentially, or assign disjoint folders: SYS-003 owns `modules/sys/authz/**` and SYS-004 owns `modules/sys/audit/**` plus `common/audit/**`. No shared file may be edited by both.

## 5. Files/modules expected to change (future work; not created now)
```
apps/api/            NestJS API: SYS auth/tenant/RBAC/audit, EMP module
apps/web/            Next.js admin web
apps/mobile/         Flutter ESS (not in this slice)
packages/shared/     Shared Zod schemas and generated API types
prisma/              schema.prisma, migrations, seed
docker-compose.yml   PostgreSQL for local/dev/test
```

## 6. Work breakdown
| Task ID | Owner | Depends on | Input documents | Expected outputs | Acceptance criteria | Required tests |
|---|---|---|---|---|---|---|
| TASK-SLICE-000 (milestone gate; no task record) | orchestrator/founder | — | This plan | Explicit development authorization | Founder approves the slice and SYS defaults | None (gate) |
| TASK-SCAF-001 | SA | TASK-SLICE-000 (gate); record: None | [[SYSTEM-ARCHITECTURE]], [[HRIS-MVP-demo]] §9 | Monorepo skeleton, lint/typecheck/build, `.env.example`, CI | Empty apps build; no secrets committed | CI lint/typecheck/build |
| TASK-DB-001 | BE | SCAF-001 | [[DATABASE-DESIGN]], [[ADR-004-sys-security-parameters]] | Compose PostgreSQL, Prisma schema/migration baseline (tenants, users, sessions, audit_logs, org, employees), seed demo tenant | Migration applies from empty DB; `prisma validate` passes | Forward migration on a disposable DB; verify the documented rollback procedure; seed idempotent |
| [[TASK-DB-002]] | orchestrator (BE implements) | DB-001 | [[DATABASE-DESIGN]] §7/§4.4 (narrow baseline), [[DECISION-REGISTER]] D-009/D-033 | Eight `tenant_id → tenants(id)` FKs, Prisma tenant relations and back-relations, two-stage `NOT VALID`/`VALIDATE` migration | AC-TEN-01…11 | Disposable-DB migration, FK-negative, and rollback-convergence tests |
| TASK-SYS-001 | BE | DB-001 | [[AUTHENTICATION-ARCHITECTURE]], [[ADR-004-sys-security-parameters]], [[API-CONTRACT]] §7 | Auth module: login (company_code optional), refresh rotation/grace/reuse, logout, admin reset (204), forced change, self-service change (D-034), Argon2id, rate limit, CSRF | AC-SYS-AUTH-01…18; no plaintext password/token returned or logged | Unit + integration AUTH cases; cookie/body transport; reuse detection |
| TASK-SYS-002 | BE | SYS-001 | [[TENANT-ISOLATION-ARCHITECTURE]], [[ADR-002-tenant-isolation]] | Tenant context (ALS), Prisma extension registry, composite-FK usage, raw-SQL guard | AC-SYS-TEN-01…09; cross-tenant 404; client tenant 400 | Two-tenant negative suite per endpoint |
| TASK-SYS-003 | BE | SYS-002 | [[PERMISSION-MATRIX]], [[SRS-EMPLOYEE]] | Permission catalog, guard, service-level scope checks for 4 roles | Role/scope matrix enforced; no self-approval; manager direct reports only | Role-negative matrix; IDOR tests |
| TASK-SYS-004 | BE | SYS-002 | [[SECURITY-DESIGN]], ADR-004 AUD-P-01…04 | Audit service + purge job, append-only grants, redaction | AC-SYS-AUD-01…08; no tokens/passwords/precise location/PII in payloads | Audit integration tests; purge idempotency |
| TASK-EMP-001 | BE | SYS-003, SYS-004 | [[SRS-EMPLOYEE]], [[API-CONTRACT]], [[DATABASE-DESIGN]] §4.8 | Employee CRUD API (no delete), status basics, pagination/filter, audit events, Employee account provisioning (`user:provision`) | AC-EMP-001…027; AC-EMP-API-001…018; AC-EMP-BE-001…020 | CRUD integration; duplicate 409; validation 422/400; cross-tenant 404 |
| TASK-WEB-001 | FE | SYS-001 | [[FRONTEND-ARCHITECTURE]] §4, [[API-CONTRACT]] | Login, forced-change, logout, error/loading states | Login works with optional company code; no token in localStorage | Component tests; mocked + real API smoke |
| TASK-WEB-002 | FE | EMP-001, WEB-001 | [[FRONTEND-ARCHITECTURE]] §6.1, [[SRS-EMPLOYEE]] | Employee list/detail/create/edit/status pages + provisioning UI | Pages match contract; permission-gated; 400/403/404/409 mapped | Component tests; E2E employee journey |
| TASK-QA-001 | QA | EMP-001, WEB-002 | [[TEST-STRATEGY]], SRS AC | Executed integration/security/E2E evidence for the slice | All slice tests pass or are justified; no unexecuted claim | Real PostgreSQL; cross-tenant; role; audit; web E2E |
| [[TASK-REV-001]] | reviewer | QA-001 | All slice artifacts | Independent review with severity findings | 0 Critical/High before DONE | Read-only review |

**DB-002/SYS-001 sequencing:** both may edit `schema.prisma`, so only one may edit it at a time. TASK-DB-002 is not a hard dependency of TASK-SYS-001 and does not block it. If both proceed, TASK-DB-002 migrates first and TASK-SYS-001 regenerates its migration against the updated schema.

## 7. Acceptance criteria
- [ ] AC-SLICE-01: Company Admin/HR Admin can sign in on web and reach the employee pages.
- [ ] AC-SLICE-02: Access token is short-lived; refresh rotates; reuse outside grace revokes the session; logout revokes.
- [ ] AC-SLICE-03: Admin reset returns 204 and never exposes the temporary password; the user is forced to change it.
- [ ] AC-SLICE-04: Tenant context comes only from the principal; a client tenant field returns 400; cross-tenant access returns 404.
- [ ] AC-SLICE-05: Company Admin/HR Admin have `employee:manage`; Manager has `employee:read:team` only; Employee has `employee:read:own` in ESS (mobile not in this slice).
- [ ] AC-SLICE-06: Employee CRUD works without delete; duplicates return 409; semantic validation 422; malformed 400; pagination/filter work.
- [ ] AC-SLICE-07: Audit rows exist for login/reset/employee changes with `actor_type`, tenant, action, request_id, and no sensitive payload.
- [ ] AC-SLICE-08: Integration and negative tests pass against real PostgreSQL; no test is claimed without execution evidence.
- [ ] AC-SLICE-09: Independent reviewer reports no unresolved Critical/High finding.

## 8. Test plan
- Unit: auth token/session logic, password policy, tenant extension, permission policy, employee validation.
- Integration (real PostgreSQL): login/refresh/logout/reset, tenant isolation, employee CRUD, audit writes, purge job.
- Contract: generated OpenAPI types match DTOs; drift check.
- Security negative: cross-tenant read/update/delete/approve, role escalation, self-scope violation, client tenant injection, refresh reuse, rate limit, inactive account.
- Web E2E: login → employee list → create → detail → edit → status → logout.
- Evidence: command, environment, date, result. Designed scenarios are not executed evidence.

## 9. Risks and rollback
- **Contract drift:** single OpenAPI source; CI regeneration diff.
- **Tenant leak:** default-deny registry, composite FKs, two-tenant tests; no raw SQL outside reviewed repositories.
- **Auth bug:** short access TTL, session revocation, reuse detection, negative tests.
- **Scope creep:** explicit non-goals; any addition needs founder approval.
- **Rollback:** work on `feat/sys-foundation`; migrations reversible on a disposable DB; no production data or destructive commands.

## 10. Open decisions
Resolved: OQ-EMP-05 → D-029; status transitions/rehire → D-030 (deferred); Manager list-vs-detail → D-031/D-058 (self-list and direct-report detail); password-change session scope → D-034.

Still open:
- `employee_no` format; emergency-contact business spec; personal-field visibility.
- SYS restricted-token lifetime, CSP, session-row retention, Argon2 benchmark.
- Production location/audit retention legal verification.

## 11. Related documents
- [[DECISION-REGISTER]]
- [[HRIS-MVP-demo]]
- [[SRS-EMPLOYEE]]
- [[PERMISSION-MATRIX]]
- [[AUTHENTICATION-ARCHITECTURE]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[SECURITY-DESIGN]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[BACKEND-ARCHITECTURE]]
- [[FRONTEND-ARCHITECTURE]]
- [[TEST-STRATEGY]]
- [[ADR-004-sys-security-parameters]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-29 | Recorded the Manager list clarification in D-058. | SA |
