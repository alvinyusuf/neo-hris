---
id: KNOWLEDGE-DECISIONS
type: decision-register
status: approved
owner: orchestrator
updated: 2026-12-18
tags: [hris, decisions]
---

# Decision Register

Record only decisions explicitly confirmed by the founder. Recommendations and assumptions belong in their respective documents until approved.

| ID | Topic | Decision | Status | Source |
|---|---|---|---|---|
| D-001 | Current delivery target | MVP demo is the immediate delivery target | Confirmed in project brief | [[HRIS-MVP-demo]] |
| D-002 | Backend architecture | Modular monolith | Confirmed 2026-12-17 by founder (FD-04) → see D-020; previously proposed in product brief | [[HRIS-basic-knowledge]] |
| D-003 | Tech stack | NestJS, Next.js, Flutter, PostgreSQL, Prisma | Confirmed 2026-12-17 by founder (FD-05) → see D-021; previously proposed in product brief | [[HRIS-basic-knowledge]] |

## Approved decisions (founder, 2026-12-17)

Approved during project initialization after review of the Initialization Decision Brief. These approvals authorize **documentation** work; application scaffolding and development still require explicit founder approval.

| ID | Ref | Topic | Decision | Type |
|---|---|---|---|---|
| D-004 | F-01 | MVP scope | The MVP boundary in [[HRIS-MVP-demo]] §3 is approved with a policy annex for details that remain to be specified. No scope expansion without founder approval. | Product |
| D-005 | F-02 | MVP role set | MVP roles are Company Admin, HR Admin, Manager, and Employee. Super Admin is deferred. Authorization must use a permission-based architecture so roles can evolve. | Product/Security |
| D-006 | F-03 | Attendance policy | IANA timezone per work location; timestamps stored in UTC; tenant default schedule with per-location override; GPS radius 100 m for the demo; GPS accuracy threshold 50 m as a quality gate that must **not** extend the geofence radius; 15-minute grace period; idempotency key for duplicate submission; online-only; clock-in rejected when location permission is denied; attendance events append-only; daily summary uses first clock-in and last clock-out. All values are configurable, never hardcoded. | Business/Technical |
| D-007 | F-04 | Leave policy | Annual entitlement 12 days as demo configuration; annual grant; calendar leave year; no carry-over in the MVP demo; weekends and public holidays excluded; balance deducted at approval; pending requests count toward available-balance validation; overlapping requests rejected; insufficient balance rejected; half-day deferred; pending cancellation allowed; approved cancellation through HR/Admin with audit; manager fallback is HR Admin. Demo values are not universal legal rules and the policy must remain configurable per company. | Business |
| D-008 | F-05 | Authentication | Hybrid short-lived JWT access token plus rotating refresh token; refresh token rotation with hashing and reuse detection; session revocation; secure httpOnly cookie for web; secure storage for Flutter; Argon2id password hashing. | Security |
| D-009 | F-06 | Tenant isolation | Shared schema with `tenant_id` enforced through a Prisma extension. Tenant identity comes only from the authenticated principal; clients may not set tenant context; isolation applies to all tenant-scoped queries; cross-tenant relations are rejected; raw SQL must respect tenant isolation; negative integration tests for cross-tenant access are mandatory. PostgreSQL RLS may be added later as hardening. | Security |
| D-010 | F-07 | Mobile ownership | Add a `mobile-engineer` agent specializing in Flutter/Dart. The `fe` agent remains responsible for Next.js web only; responsibilities must not be mixed. | Delivery |
| D-011 | F-08 | Deployment | Local development uses Docker Compose with PostgreSQL; local testing precedes deployment; a hosted demo is the target deployment; VPS and hosting cost are deferred until the vertical slice is ready; HTTPS is mandatory for GPS testing on physical devices. | Delivery/Technical |
| D-012 | F-09 | Demo organization | The demo uses a fictional company with approximately 50 employees. | Product |
| D-013 | F-10 | Documentation language | Bahasa Indonesia for product/business documentation; English for engineering documentation. | Documentation |
| D-014 | F-11 | Password reset | Admin-assisted reset issues a temporary password and forces a password change at next login. | Business/Security |
| D-015 | F-12 | Access scope | Managers access direct reports only. Company Admin has company-level administrative access. | Business/Security |
| D-016 | F-13 | Half-day leave | Deferred from the MVP. | Product |
| D-017 | FD-01 | Temporary password delivery | Admin-assisted reset with an admin-supplied temporary password. The server validates policy, stores only an Argon2id hash, revokes all sessions, sets `must_change_password = true`, returns HTTP 204, and never returns or logs the plaintext password. Email delivery is deferred. | Security |
| D-018 | FD-02 | Pending leave reservation | Pending requests reserve available balance. Rejection and pending cancellation release the reservation exactly once without changing used balance, using a transaction-safe, idempotent ledger. | Business/Technical |
| D-019 | FD-03 | Tenant login resolution | Login uses company code + email + password. Company code is optional when the email uniquely identifies one tenant and required by hosted clients when it matches multiple tenants. Authentication errors do not disclose tenant existence or membership. Tenant context is established server-side; client tenant IDs are never trusted. | Security |
| D-020 | FD-04 | Architecture | Modular monolith approved for the MVP, with clear module boundaries and no unnecessary distributed-system complexity. Confirms D-002. | Architecture |
| D-021 | FD-05 | Technology stack | MVP stack approved: NestJS, Next.js, Flutter/Dart, PostgreSQL, Prisma. Redis, BullMQ, and object storage are deferred until justified. Confirms D-003. | Technical |
| D-022 | FD-06 | Password policy | Minimum 12 characters, passphrases supported, no mandatory composition rules, Argon2id hashing, authentication rate limiting, and no forced periodic expiration in the MVP. | Security |
| D-023 | FD-07 | Location data retention | Demo retention configuration is 90 days, configurable, with a documented purge strategy. Attendance business records are separated from precise location data where feasible. Privacy implications documented; production retention requires legal/regulatory verification. 90 days is not claimed as universally compliant. | Privacy |
| D-024 | FD-08 | Approved leave cancellation | HR Admin or authorized Company Admin may cancel approved leave. Only the unused portion is returned; consumed leave is not automatically refunded. Transaction-safe ledger with exactly-once adjustment, recording actor, timestamp, reason, and adjustment details. HR adjustments are auditable. | Business |
| D-025 | FC-01 | MVP role set reconfirmed | The MVP has exactly four roles: Company Admin, HR Admin, Manager, Employee. This reconfirms D-005. | Product |
| D-026 | FC-02 | Audit retention (AUD-P-04) | Demo audit retention is 365 days and configurable. Production retention requires legal/regulatory verification. No universal compliance is claimed. | Security/Privacy |
| D-027 | FC-03 | First vertical slice | SYS authentication, tenant context, permission enforcement, audit service, employee identity CRUD, Next.js web integration, and PostgreSQL integration with negative security tests. | Delivery |
| D-028 | FC-04 | Development architecture | Modular monolith using NestJS, Next.js, Flutter, PostgreSQL, and Prisma. This reconfirms D-002/D-003. | Architecture |
| D-029 | Founder 2026-12-18 | Employee account provisioning | A dedicated `user:provision` permission. HR Admin may provision an Employee login account linked to an existing employee record and may only provision the Employee role. HR Admin cannot create/assign Company Admin, HR Admin, or Manager roles. Company Admin retains full user/role management. Provisioning is tenant-scoped and audited. HR Admin does not receive unrestricted `user:manage`. | Security/Authorization |
| D-030 | Founder 2026-12-18 | Employee lifecycle scope | Complex status-transition and rehire rules are deferred outside Slice 1. Only approved basic employee creation and profile management are implemented. Unresolved lifecycle requirements remain in the issue register. | Product/Business |
| D-031 | Founder 2026-12-18 | Manager employee visibility | Manager access remains detail-only under an explicitly authorized direct-report scope. Manager employee list access is not implemented yet and is revisited after business requirements are approved. | Product/Security |
| D-032 | Founder 2026-12-18 | SYS technical defaults | ADR-004 adopted defaults are approved as the MVP implementation baseline, preserving all configurable parameters and security requirements. Argon2id must be benchmarked before production release; a production security review remains mandatory. | Security/Technical |
| D-033 | Founder 2026-12-18 | IP privacy | Raw IP addresses are not persisted in audit events. Use a documented privacy-preserving hash strategy and reconcile `sessions.ip_address` with the audit schema consistently, preserving security-investigation needs without unnecessary raw-IP retention. | Privacy/Security |
| D-034 | Founder 2026-12-18 | Password-change session scope | On a successful self-service password change, revoke all other active session families of the user and preserve the current authenticated family. The current session stays usable; other devices can no longer authenticate or refresh. Audit the password change and revocations without logging passwords, tokens, or secrets. Founder approved Option B. | Security |

Detailed business rules live in [[BRD-ATTENDANCE]], [[BRD-LEAVE]], and the SRS documents once authored. Canonical technical design lives in `docs/03-architecture/`.

## Decision status summary

- **Approved:** D-001 (project brief), D-004 through D-034 (founder; D-017 to D-024 approved 2026-12-17; D-025 to D-028 and D-029 to D-034 approved 2026-12-18).
- **Confirmed 2026-12-17:** D-002 (see D-020), D-003 (see D-021); reconfirmed 2026-12-18 by D-028.
- **Deferred:** see below.

## Deferred decisions

| Item | Reason | Revisit when |
|---|---|---|
| Final Basic/Pro package split and pricing | Not needed for the demo | Commercial planning |
| Self-hosted licensing and support model | Post-demo commercial concern | After demo |
| Payroll scope and detailed rules | Outside MVP | Product expansion |
| First fingerprint hardware integration | Outside MVP; GPS is the first adapter | After MVP |
| Half-day leave (D-016) | Adds day-counting and balance complexity | After MVP |
| PostgreSQL RLS | Hardening, not required for MVP | Before commercial multi-tenant rollout |
| Redis/BullMQ and object storage | Not needed until notifications, jobs, or document upload | When those features start |
| Hosted VPS and hosting cost | Deferred until the vertical slice is ready | Before hosted demo |
| Production legal/compliance verification | Requires HR/legal expertise | Before commercial deployment |

## Demo assumptions and limitations

- The numeric demo values (12 leave days, 100 m radius, 50 m accuracy threshold, 15-minute grace) are configuration for the demo, not universal legal policy.
- Indonesian statutory references in [[HRIS-basic-knowledge]] §14 require expert HR/legal verification before being treated as compliance.
- The MVP has four fixed roles; Super Admin is a platform-level role deferred from the demo.
- No application source code exists at the time of this register update; these are documentation decisions, not implementation evidence.
- The `mobile-engineer` agent definition is added to `.opencode/agents/`, but a running harness session may not load it until it is restarted.

## Open decisions

Status 2026-12-17: attendance and leave business rules are addressed by D-006 and D-007. The remaining items are deferred or still open.

- [ ] Confirm final Basic/Pro package split and pricing. (Deferred)
- [ ] Confirm self-hosted licensing and support model. (Deferred)
- [ ] Define payroll scope and detailed rules (outside MVP). (Deferred)
- [ ] Select first fingerprint hardware integration (outside MVP). (Deferred)
- [x] Confirm detailed attendance and leave business rules before implementation. → D-006, D-007
- [x] Decide account-creation authority (OQ-EMP-05): HR Admin demo flow vs `user:manage` Company Admin. → D-029 (`user:provision`, Employee role only).
- [x] Decide EMP status-transition matrix and Manager list-vs-detail scope (OQ-EMP-04, OQ-EMP-12). → D-030 (deferred), D-031 (detail-only).

Use [[TEMPLATE-ADR]] for technical decisions and update this register with links.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-17 | Recorded founder-approved initialization decisions D-004 to D-016; marked attendance/leave rules addressed; documented deferred items, demo assumptions, and limitations. | orchestrator |
| 2026-12-17 | Registered founder approvals FD-01 to FD-08 as D-017 to D-024; confirmed D-002/D-003 via D-020/D-021. | orchestrator |
| 2026-12-18 | Registered founder approvals D-025 to D-028: four-role reconfirmation, 365-day configurable audit retention (AUD-P-04), first vertical slice, and development architecture reconfirmation. | orchestrator |
| 2026-12-18 | Registered founder approvals D-029 to D-033: `user:provision` account provisioning, Slice 1 lifecycle scope, Manager detail-only visibility, SYS technical defaults baseline, and IP-privacy reconciliation. | orchestrator |
| 2026-12-18 | Registered founder approval D-034: self-service password change revokes all other session families while preserving the current session. | orchestrator |
