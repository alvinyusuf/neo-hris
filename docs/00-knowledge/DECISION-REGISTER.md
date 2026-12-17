---
id: KNOWLEDGE-DECISIONS
type: decision-register
status: approved
owner: orchestrator
updated: 2026-12-17
tags: [hris, decisions]
---

# Decision Register

Record only decisions explicitly confirmed by the founder. Recommendations and assumptions belong in their respective documents until approved.

| ID | Topic | Decision | Status | Source |
|---|---|---|---|---|
| D-001 | Current delivery target | MVP demo is the immediate delivery target | Confirmed in project brief | [[HRIS-MVP-demo]] |
| D-002 | Backend architecture | Modular monolith | Proposed in product brief; confirm before treating as binding | [[HRIS-basic-knowledge]] |
| D-003 | Tech stack | NestJS, Next.js, Flutter, PostgreSQL, Prisma | Proposed in product brief; confirm repository alignment | [[HRIS-basic-knowledge]] |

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

Detailed business rules live in [[BRD-ATTENDANCE]], [[BRD-LEAVE]], and the SRS documents once authored. Canonical technical design lives in `docs/03-architecture/`.

## Decision status summary

- **Approved:** D-001 (project brief), D-004 through D-016 (founder, 2026-12-17).
- **Proposed, awaiting confirmation:** D-002 (modular monolith), D-003 (stack) as written. Deployment-related stack items are covered by D-011.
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

Use [[TEMPLATE-ADR]] for technical decisions and update this register with links.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-17 | Recorded founder-approved initialization decisions D-004 to D-016; marked attendance/leave rules addressed; documented deferred items, demo assumptions, and limitations. | orchestrator |
