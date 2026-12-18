---
id: ARCH-SYSTEM-001
type: system-architecture
status: proposed
owner: SA
created: 2026-12-15
updated: 2026-12-17
tags: [hris, architecture, modular-monolith]
---

# System Architecture

> **Status: proposed.** Reconciled with founder-approved decisions D-004 … D-024 and the proposed BRD/SRS. Not an approved implementation contract. Open items are marked.

## 1. Context

HRIS is a web + mobile application backed by a central API and PostgreSQL database. The MVP demo is the immediate delivery target (D-001, D-004); the same codebase must remain a credible foundation for the hosted and self-hosted commercial product ([[HRIS-basic-knowledge]]). The MVP is a multi-tenant, permission-based system with four roles (D-005) and strict tenant isolation (D-009).

## 2. Stack

| Layer | Technology | Status |
|---|---|---|
| API | NestJS (TypeScript) | Agreed stack baseline |
| Web | Next.js (TypeScript) | Agreed stack baseline |
| Mobile | Flutter (Dart) | Agreed stack baseline |
| Database | PostgreSQL | Agreed stack baseline |
| ORM | Prisma | Agreed stack baseline |
| Cache/queue | Redis + BullMQ | **Not in MVP**; only when notifications/jobs are needed |
| Object storage | S3-compatible | **Not in MVP**; deferred |
| Local runtime | Docker Compose + PostgreSQL | D-011 |
| Hosted demo | VPS with HTTPS | D-011; cost deferred |

D-002 (modular monolith) and D-003 (stack) are **confirmed** by the founder (D-020 and D-021 respectively) and are the approved baseline for the MVP.

## 3. Architecture style

Modular monolith: one backend deployable with explicit internal module boundaries. No microservices without a documented, founder-approved decision. Each module owns its tables, API surface, and permissions; modules do not read or write another module's tables directly ([[HRIS-basic-knowledge]] §5.2).

## 4. Logical modules (MVP)

| Code | Module | Responsibilities in MVP |
|---|---|---|
| SYS | System & security | Tenancy, users, roles/permissions, authentication/sessions, password reset, audit log, company settings. |
| ORG | Organization | Departments, positions, work locations (geofence, timezone, schedule override). |
| EMP | Employee | Employee master data, manager relation, status, emergency contacts. |
| ATT | Attendance | GPS clock-in/out via `AttendanceProvider`, event storage, daily summary, lateness. |
| LEV | Leave | Leave types, balances + ledger, requests, one-level approval, holidays. |
| ESS | Employee self-service | Employee-facing composition of EMP/ATT/LEV (mobile); no own tables. |
| RPT | Reporting/dashboard | Read-only aggregates for the HR dashboard. |

HRA and PAY are later product modules and are outside the MVP.

## 5. Dependency direction

Allowed direction (a module may depend only on modules above it):

```
RPT ─────────────► EMP, ATT, LEV (read contracts only)
ESS ─────────────► EMP, ATT, LEV
ATT ─────────────► EMP
LEV ─────────────► EMP
EMP ─────────────► ORG, SYS
ORG ─────────────► SYS
SYS ─────────────► (none)
```

Rules:

- `SYS` is the kernel: identity, tenant resolution, authorization, audit. Every module depends on it.
- `ORG` and `EMP` are core. `ATT` and `LEV` depend on **EMP contracts only**; they never import ORG repositories or read ORG tables.
- Attendance obtains work-location data (geofence radius, accuracy threshold, grace, timezone, schedule, working days) through an EMP service/read model. EMP owns that read model and is the only module that reads ORG's `work_locations` table.
- `ESS` is a composition layer for the mobile experience, not a data owner.
- `RPT` reads through module query contracts; it does not write business tables.
- Cross-module interaction uses exported module services or explicit domain events, never direct SQL into another module's tables.
- No dependency cycles. `ATT` and `LEV` must not depend on each other in MVP.

## 6. Module boundaries (data ownership)

| Module | Owned tables (see [[DATABASE-DESIGN]]) |
|---|---|
| SYS | `tenants`, `users`, `sessions`, `audit_logs` |
| ORG | `departments`, `positions`, `work_locations` |
| EMP | `employees`, `emergency_contacts` |
| ATT | `attendance_events`, `attendance_days` |
| LEV | `leave_types`, `leave_balances`, `leave_balance_transactions`, `leave_requests`, `holidays` |
| ESS | none |
| RPT | none (read-only projections) |

`manager_id` lives on `employees` (EMP) and is consumed by LEV for approval scoping via an EMP query contract (D-015).

## 7. Deployment views

### 7.1 Local development (D-011)

Docker Compose with:

- `postgres` (PostgreSQL, persistent volume)
- `api` (NestJS)
- `web` (Next.js)
- Mobile app runs on an emulator or physical device against the local API; HTTPS is mandatory for GPS testing on physical devices.

Redis and object storage are absent until a feature needs them. Exact compose service names and ports are implementation details.

### 7.2 Hosted demo (future)

- Single VPS running the same images behind a reverse proxy with TLS (HTTPS mandatory for GPS).
- Multi-tenant database (shared schema, `tenant_id`).
- Hosting cost and provider are deferred (D-011).
- CI/CD, backups, and monitoring are **Open**.

### 7.3 Self-hosted (commercial, later)

Single-tenant installation via Docker Compose with a license key. Not part of MVP delivery.

## 8. Cross-cutting requirements

| Concern | Requirement | Reference |
|---|---|---|
| Tenant isolation | `tenant_id` from principal only; Prisma extension; composite FKs; cross-tenant relations impossible; negative tests mandatory. | D-009, [[TENANT-ISOLATION-ARCHITECTURE]], [[DATABASE-DESIGN]] |
| Authentication | Short-lived JWT + rotating refresh token with hashing and reuse detection; web httpOnly cookie; Flutter secure storage; Argon2id. | D-008, [[AUTHENTICATION-ARCHITECTURE]] |
| Authorization | Permission-based guards plus service-level object scoping (self/team/tenant). | D-005, D-015, [[PERMISSION-MATRIX]] |
| Audit | Append-only `audit_logs`; no UI in MVP. | MVP brief §3 |
| Time | Store UTC; display in work-location IANA timezone; server clock proposed. | D-006 |
| API contract | OpenAPI as the explicit contract; path versioning, Problem Details, cursor pagination, drift gate. | [[ADR-003-api-contract-conventions]] |
| Validation | Whitelist DTO validation at the boundary; reject unknown properties; never accept `tenant_id`. | [[API-CONTRACT]] |
| Privacy | No precise location or personal data in logs/errors; minimize returned fields. | [[SECURITY-DESIGN]] |
| Configuration | Radius, accuracy threshold, grace, schedules, timezones, leave entitlement are configuration, never hardcoded. | D-006, D-007 |
| Demo data | Synthetic fictional company (~50 employees). | D-012 |
| Attendance adapter | `AttendanceProvider` interface; GPS is the first adapter. | MVP brief §4 |

## 9. Runtime request flow

1. Client sends `Authorization: Bearer <access token>`.
2. Authentication guard validates the JWT and builds the principal (`user_id`, `tenant_id`, role, permissions).
3. Permission guard checks the coarse permission for the route.
4. The Prisma tenant extension scopes every query to the principal's tenant.
5. The service performs object-level checks (ownership, direct-report scope, status) and business rules.
6. Writes that must be atomic (leave approval) run in a transaction with row locks.
7. Audit entries are written for security-relevant changes.
8. Errors are returned as RFC 9457 Problem Details.

## 10. Open architecture decisions

| Item | Status |
|---|---|
| PostgreSQL RLS as hardening | Deferred (decision register) |
| Object storage for employee documents | Deferred (not MVP) |
| Redis/BullMQ for notifications/jobs | Deferred until needed |
| CI/CD pipeline and hosting provider | Open |
| Backup/restore and monitoring | Open |
| Location-data retention | Resolved (D-023): configurable 90-day demo retention with purge |
| Refresh-token transport details | Open (auth design) |
| Employee status catalog | Open (see [[DATABASE-DESIGN]] §11) |
| Login-email uniqueness | Resolved (D-019): unique per tenant; optional `company_code` |

## 11. Related documents

- [[HRIS-basic-knowledge]]
- [[HRIS-MVP-demo]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[SECURITY-DESIGN]]
- [[AUTHENTICATION-ARCHITECTURE]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[ADR-003-api-contract-conventions]]
- [[PERMISSION-MATRIX]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[TEST-STRATEGY]]
- [[DECISION-REGISTER]]
- [[TEMPLATE-SYSTEM-DESIGN]]
