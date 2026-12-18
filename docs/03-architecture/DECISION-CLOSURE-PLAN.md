---
id: PLAN-INIT-001
type: implementation-plan
status: proposed
owner: orchestrator
created: 2026-12-17
updated: 2026-12-17
tags: [hris, implementation, reconciliation, decisions]
---

# Implementation Plan — Decision Closure and Issue Reconciliation

> **Status 2026-12-17:** The founder approved FD-01 to FD-08 (recorded as D-017 to D-024) and confirmed D-002/D-003 (D-020/D-021). Statements below that say "proposed" or "Pending founder" describe the pre-approval snapshot and are superseded by the decision register. Reconciliation was executed; final technical approval remains with the founder.

## 1. Objective
Prepare Neoprism HRIS for final technical documentation approval by closing founder decisions, resolving the two High review findings, and prioritizing the 17 Medium findings. This plan produces documentation corrections only; it does not start application development.

## 2. Source requirements and design
- [[DECISION-REGISTER]]: D-002 and D-003 were confirmed on 2026-12-17 (D-020/D-021); D-004 to D-024 are founder-approved.
- [[KNOWN-ISSUES]]: KI-005 (review reconciliation), KI-006 (temporary password), KI-007 (pending leave release).
- [[AGENT-HANDOFF]] and the Initialization Completion Report.
- Independent review report of 2026-12-17 (0 Critical, 2 High, 17 Medium, 11 Low).
- [[AUTHENTICATION-ARCHITECTURE]] (AUTH-OQ-01, AUTH-OQ-04, AUTH-OQ-09).
- [[TENANT-ISOLATION-ARCHITECTURE]] (TEN-OQ-03).
- [[SRS-LEAVE]] (A1/A2 and balance rules), [[DATABASE-DESIGN]] §8.4, [[BACKEND-ARCHITECTURE]], [[API-CONTRACT]], `docs/03-architecture/openapi.yaml`.

## 3. Scope / exclusions
**In scope:** documentation reconciliation, decision briefs, traceability fixes, contract consistency, memory correction after re-review.
**Out of scope:** application source code, monorepo scaffold, Prisma schema files, deployment, changing approved business rules without founder approval, renumbering existing requirement IDs.

## 4. Dependencies
- Founder answers to FD-01 to FD-08 are required before contract edits.
- SA contract reconciliation must finish before BA/BE/FE/mobile alignment.
- Independent re-review must finish before final technical approval.

## 5. Files/modules expected to change
| Area | Files | Primary owner |
|---|---|---|
| Security/auth contract | [[AUTHENTICATION-ARCHITECTURE]], [[TENANT-ISOLATION-ARCHITECTURE]], [[SECURITY-DESIGN]], ADR-001, ADR-002 | SA |
| Data/API contract | [[DATABASE-DESIGN]], [[API-CONTRACT]], `openapi.yaml`, [[SYSTEM-ARCHITECTURE]], ADR-003 | SA |
| Business requirements | [[SRS-ATTENDANCE]], [[SRS-LEAVE]], [[BRD-ATTENDANCE]], [[BRD-LEAVE]], [[PERMISSION-MATRIX]] | BA |
| Backend design | [[BACKEND-ARCHITECTURE]] | BE |
| Frontend design | [[FRONTEND-ARCHITECTURE]] | FE |
| Mobile design | [[MOBILE-ARCHITECTURE]] | mobile-engineer |
| Quality | [[TEST-STRATEGY]] | QA |
| Product scope wording | [[HRIS-MVP-demo]] (only if scope/annex language changes) | PM |
| Decisions/memory/index | [[DECISION-REGISTER]], [[PROJECT-CONTEXT]], [[CURRENT-STATE]], [[KNOWN-ISSUES]], [[ACTIVE-WORK]], [[AGENT-HANDOFF]], [[INDEX]], [[MEMORY-CHANGELOG]] | orchestrator |

## 6. Work breakdown

### 6.1 Founder decision brief

#### FD-01 — KI-006: temporary password delivery
- **Current documented state:** D-014 approves admin-assisted reset with a temporary password and forced change. AUTH-OQ-09 (delivery channel and expiry) is open. `openapi.yaml` returns `temporary_password` in a `200` response. [[API-CONTRACT]] says the administrator issues a temporary password. [[BACKEND-ARCHITECTURE]] says the temporary password is never logged or returned.
- **Conflicting documents:** `openapi.yaml` and [[API-CONTRACT]] vs [[BACKEND-ARCHITECTURE]] and [[AUTHENTICATION-ARCHITECTURE]].
- **Options:**
  1. Return the temporary password in the API response (current OpenAPI). **Not acceptable:** exposes a secret to logs, caches, and browser tooling.
  2. Administrator supplies the temporary password in the request; the server validates policy, revokes sessions, sets `must_change_password`, and returns `204`. The administrator communicates it out-of-band.
  3. Server generates it and delivers it by email/SMS (requires infrastructure outside the MVP).
  4. Server generates a one-time reset link/token delivered out-of-band (same infrastructure dependency).
- **Recommended option:** Option 2 for the MVP, with Option 3 as a later enhancement.
- **Technical reasoning:** No email infrastructure exists in the MVP; Option 2 keeps the secret out of API responses and logs, preserves forced change and session revocation, and is upgradeable to Option 3.
- **Affected documents/agents:** [[AUTHENTICATION-ARCHITECTURE]], [[API-CONTRACT]], `openapi.yaml`, [[BACKEND-ARCHITECTURE]], [[SECURITY-DESIGN]]; SA and BE. Founder approval required (security boundary).

#### FD-02 — KI-007: pending leave release on rejection/cancellation
- **Current documented state:** D-007 says pending requests count toward available balance and balance is deducted at approval. [[DATABASE-DESIGN]] defines `pending_days` and §8.4 releases it on rejection and pending cancellation. [[SRS-LEAVE]] A1 says "saldo tidak berubah" on rejection, and A2 describes PENDING as not deducting balance but releasing a validation reservation. [[BACKEND-ARCHITECTURE]] says rejection makes no balance change.
- **Conflicting documents:** [[SRS-LEAVE]] and [[BACKEND-ARCHITECTURE]] vs [[DATABASE-DESIGN]] §8.4.
- **Options:**
  1. Release `pending_days` exactly once on REJECTED or CANCELLED (pending), leaving `used_days` unchanged; ledger entry with idempotency key.
  2. Keep the hold after rejection (literal SRS wording), which permanently reduces available balance.
  3. Reserve by deducting `used_days` at submission and restore on rejection.
- **Recommended option:** Option 1.
- **Technical reasoning:** It preserves the approved pending-hold model without leaking balance, matches the database design, and remains auditable through the ledger.
- **Affected documents/agents:** [[SRS-LEAVE]], [[BACKEND-ARCHITECTURE]], [[DATABASE-DESIGN]], [[TEST-STRATEGY]]; BA, BE, SA. Founder decision on business semantics.

#### FD-03 — Tenant login resolution
- **Current documented state:** AUTH-OQ-01 is open. [[AUTHENTICATION-ARCHITECTURE]] uses `{identifier, password}`. [[API-CONTRACT]] and `openapi.yaml` use `email`. [[DATABASE-DESIGN]] enforces email uniqueness per tenant only.
- **Conflicting documents:** authentication vs API/OpenAPI; per-tenant email uniqueness vs single email login.
- **Options:**
  1. Globally unique email across tenants.
  2. Required company code/slug/subdomain at login.
  3. Optional company code: resolve by email when unique; if the email exists in multiple tenants, require a company code without revealing tenants.
- **Recommended option:** Option 3 (with `company_code` optional for self-hosted and explicit for ambiguous hosted accounts).
- **Technical reasoning:** It preserves per-tenant uniqueness, supports self-hosted single-tenant installs, avoids tenant enumeration, and keeps the demo frictionless with one seeded tenant.
- **Affected documents/agents:** [[AUTHENTICATION-ARCHITECTURE]], [[API-CONTRACT]], `openapi.yaml`, [[DATABASE-DESIGN]], [[TENANT-ISOLATION-ARCHITECTURE]]; SA. Founder approval (authentication boundary).

#### FD-04 — D-002: modular monolith
- **Current documented state:** `proposed` in [[DECISION-REGISTER]]; treated as the working architecture in [[SYSTEM-ARCHITECTURE]] and by AGENTS.md guardrails.
- **Options:** confirm modular monolith; switch to microservices; defer.
- **Recommended option:** confirm modular monolith.
- **Technical reasoning:** The MVP is one deployable with explicit module boundaries; AGENTS.md forbids microservices without approval; no documented evidence justifies distributed complexity.
- **Affected documents/agents:** [[DECISION-REGISTER]], [[SYSTEM-ARCHITECTURE]], [[PROJECT-CONTEXT]]; orchestrator/SA.

#### FD-05 — D-003: technology stack
- **Current documented state:** `proposed`: NestJS, Next.js, Flutter, PostgreSQL, Prisma. D-011 covers Docker Compose/PostgreSQL for deployment; Redis and object storage are deferred.
- **Options:** confirm as-is; change a component (invalidates current contracts); defer.
- **Recommended option:** confirm as-is for the MVP.
- **Technical reasoning:** The documentation, architecture, and planned tests are built around this stack; no evidence shows a blocking limitation. Changing it now would invalidate the contract set.
- **Affected documents/agents:** [[DECISION-REGISTER]], [[PROJECT-CONTEXT]], [[SYSTEM-ARCHITECTURE]]; orchestrator.

#### FD-06 — Password policy (AUTH-OQ-04)
- **Current documented state:** open. `openapi.yaml` currently encodes `minLength: 8`. [[AUTHENTICATION-ARCHITECTURE]] and [[SECURITY-DESIGN]] leave length, complexity, expiry, and lockout open.
- **Options:** minimum 8 with composition rules; minimum 12 allowing passphrases (recommended); longer minimum with breach-list integration.
- **Recommended option:** minimum 12 characters, no mandatory composition, Argon2id hashing, rate limiting/lockout, no forced expiry in the MVP, forced change only after admin reset.
- **Technical reasoning:** Length is a stronger control than composition; 12 is a secure default that does not over-constrain the demo. Final numbers remain configurable.
- **Affected documents/agents:** [[AUTHENTICATION-ARCHITECTURE]], [[SECURITY-DESIGN]], `openapi.yaml`, [[HRIS-MVP-demo]] Annex A.5; SA. Founder approval (security boundary).

#### FD-07 — Location data retention
- **Current documented state:** OQ-ATT-01 open. [[DATABASE-DESIGN]] stores coordinates, accuracy, and computed distance on attendance events. [[SECURITY-DESIGN]] requires minimization.
- **Options:** keep coordinates as long as attendance records; purge after a fixed window (e.g., 90 days); store only within-radius boolean and distance.
- **Recommended option:** retain coordinates for a configurable window (recommend 90 days) with a purge job; keep non-location attendance facts longer. Legal verification is required.
- **Technical reasoning:** Coordinates are sensitive personal data; short retention with audit-safe derived facts balances dispute handling and privacy.
- **Affected documents/agents:** [[SRS-ATTENDANCE]], [[DATABASE-DESIGN]], [[SECURITY-DESIGN]]; BA, SA. Founder plus legal input.

#### FD-08 — Approved leave cancellation and balance
- **Current documented state:** D-007 approves HR/Admin cancellation of approved leave with audit. OQ-LEV-02 (balance restoration and effective date) is open; [[SRS-LEAVE]] A3 says behavior waits for OQ-LEV-02.
- **Options:** restore all deducted days; restore only unused days before leave starts; no restore, manual adjustment only.
- **Recommended option:** restore the unused portion, exactly once, with ledger and audit; if the leave has started, HR performs a documented adjustment. Effective date = cancellation date.
- **Technical reasoning:** This avoids granting back consumed leave, keeps the ledger reconcilable, and gives HR an explicit path for edge cases.
- **Affected documents/agents:** [[SRS-LEAVE]], [[DATABASE-DESIGN]], [[BACKEND-ARCHITECTURE]]; BA, SA, BE. Founder business decision.

### 6.2 High issue resolution plan
| Finding | Root cause | Resolution | Dependent decisions | Owner |
|---|---|---|---|---|
| H-01 plaintext temporary password | OpenAPI exposes a secret; AUTH-OQ-09 open | Apply FD-01, then align AUTH, API, OpenAPI, BACKEND, SECURITY (also M-02) | FD-01 | SA + BE |
| H-02 pending hold on rejection | SRS/backend wording vs database ledger | Apply FD-02, then align SRS, backend, database, tests (also M-05) | FD-02 | BA + BE + SA |

### 6.3 Medium issue prioritization
| ID | Finding (short) | Class | Owning agent | Affected documents |
|---|---|---|---|---|
| M-01 | Login contract inconsistent (`identifier` vs `email`, tenant resolution) | **P0** | SA | AUTH, API-CONTRACT, openapi, DATABASE |
| M-02 | Password-reset path/status/response differ | **P0** | SA | AUTH, API-CONTRACT, openapi |
| M-03 | Auth error-code vocabulary not shared | P1 | SA | AUTH, API-CONTRACT |
| M-04 | Module dependency direction conflicts with product doc | P1 | SA (PM only if product doc changes) | SYSTEM-ARCHITECTURE, BACKEND |
| M-05 | Overlap reserving statuses differ | **P0** | SA + BE + BA | DATABASE, BACKEND, SRS-LEAVE |
| M-06 | Backend calls ledger undecided though database defines it | P1 | BE | BACKEND |
| M-07 | GPS accuracy/grace field ownership inconsistent | **P0** | SA + BA | API-CONTRACT, openapi, DATABASE, PERMISSION-MATRIX |
| M-08 | User–employee 1:1 not enforced by unique constraint | **P0** | SA | DATABASE |
| M-09 | SRS-ATTENDANCE traceability mismatches, missing AC | P1 | BA | SRS-ATTENDANCE |
| M-10 | SRS-LEAVE traceability errors and orphan rules | P1 | BA | SRS-LEAVE, BRD-LEAVE |
| M-11 | Leave-type/holiday authority conflict | P1 | BA | SRS-LEAVE, PERMISSION-MATRIX |
| M-12 | Proposed stack treated as binding | **P0** | Founder + orchestrator | DECISION-REGISTER, PROJECT-CONTEXT |
| M-13 | Memory asserts unevidenced events/state | P1 | orchestrator | memory files |
| M-14 | Acceptance criteria not testable | P1 | BA + QA | SRS documents, TEST-STRATEGY |
| M-15 | OpenAPI encodes undecided password policy | **P0** | SA | openapi, AUTH, SECURITY |
| M-16 | Company-settings permission/screen without API endpoint | P1 | SA + BA + FE | API-CONTRACT, openapi, PERMISSION-MATRIX, FRONTEND |
| M-17 | MVP annex says SRS do not exist | P2 (verify) | orchestrator | HRIS-MVP-demo |

**Counts:** P0 = 7 (M-01, M-02, M-05, M-07, M-08, M-12, M-15); P1 = 9; P2 = 1.

### 6.4 File ownership (no overlaps)
| Owner | Exclusive files |
|---|---|
| SA | AUTHENTICATION-ARCHITECTURE, TENANT-ISOLATION-ARCHITECTURE, SECURITY-DESIGN, DATABASE-DESIGN, API-CONTRACT, openapi.yaml, SYSTEM-ARCHITECTURE, ADR-001, ADR-002, ADR-003 |
| BA | SRS-ATTENDANCE, SRS-LEAVE, BRD-ATTENDANCE, BRD-LEAVE, PERMISSION-MATRIX |
| BE | BACKEND-ARCHITECTURE |
| FE | FRONTEND-ARCHITECTURE |
| mobile-engineer | MOBILE-ARCHITECTURE |
| QA | TEST-STRATEGY |
| PM | HRIS-MVP-demo |
| orchestrator | DECISION-REGISTER, PROJECT-CONTEXT, CURRENT-STATE, ACTIVE-WORK, KNOWN-ISSUES, AGENT-HANDOFF, INDEX, MEMORY-CHANGELOG |

### 6.5 Dependency order
1. Founder answers FD-01 to FD-08; orchestrator records them in [[DECISION-REGISTER]] only after explicit approval.
2. SA reconciles the contract set: M-01, M-02, M-03, M-04, M-05 (schema side), M-07, M-08, M-15, M-16 (API side).
3. BA aligns business documents: M-05 (SRS side), M-07 (matrix), M-09, M-10, M-11, M-14, M-16 (matrix).
4. BE aligns [[BACKEND-ARCHITECTURE]]: M-05 (backend side), M-06.
5. FE and mobile-engineer align their architecture documents after the contract freeze: M-16 (FE) and auth/contract references.
6. QA verifies acceptance-criteria testability: M-14.
7. Orchestrator reconciles memory and index: M-12 (after founder), M-13, M-17.
8. Reviewer re-reviews the changed set.

## 7. Acceptance criteria
Final readiness requires all of the following:
- [ ] FD-01 to FD-08 answered by the founder and recorded with approved status.
- [ ] D-002 and D-003 explicitly confirmed or changed; the register and project context agree.
- [ ] All P0 Medium findings closed with documented evidence.
- [ ] No High finding remains open.
- [ ] Cross-document consistency verified for: login field/tenant resolution, reset path and status, auth error codes, overlap reserving statuses, GPS/grace field ownership, pending-balance release, user–employee uniqueness, and language rule.
- [ ] SRS traceability has no orphan rules and every acceptance criterion is objectively testable.
- [ ] `openapi.yaml` parses and matches [[API-CONTRACT]]; no undecided constraint is encoded as final.
- [ ] Memory contains no unresolved decision stored as approved and no unverified claim presented as fact.
- [ ] [[INDEX]] covers all maintained documents.
- [ ] Independent re-review reports 0 Critical and 0 High.
- [ ] Founder approves the technical documentation set.

## 8. Test plan
- Parse/validate `openapi.yaml` and check it against the API-CONTRACT endpoint index.
- Run the repository wikilink check; template placeholders are acceptable, real broken links are not.
- Grep-based consistency checks for the shared terms in §7.
- Verify BRD → SRS → AC traceability by ID.
- Verify each CROSS-tenant, role, and balance rule has a negative test reference.
- Independent reviewer pass on the changed documents and memory.

## 9. Risks and rollback
- **Risk:** parallel edits to one file. **Mitigation:** exclusive file ownership in §6.4.
- **Risk:** policy invented under time pressure. **Mitigation:** mark configurable and keep OQs open; founder decides.
- **Risk:** OpenAPI drift. **Mitigation:** one SA owner, regenerate and diff.
- **Risk:** memory contradiction. **Mitigation:** orchestrator-only memory writes after evidence.
- **Risk:** legal assumptions. **Mitigation:** expert verification for Indonesian HR/privacy rules.
- **Rollback:** each change is a documentation edit; revert the affected file to its previous content via Git (only with founder authorization).

## 10. Decision status
| ID | Decision | Status | Register |
|---|---|---|---|
| FD-01 | Temporary password delivery | Approved 2026-12-17 | D-017 |
| FD-02 | Pending leave release | Approved 2026-12-17 | D-018 |
| FD-03 | Tenant login resolution | Approved 2026-12-17 | D-019 |
| FD-04 | Confirm D-002 modular monolith | Approved 2026-12-17 | D-020 |
| FD-05 | Confirm D-003 stack | Approved 2026-12-17 | D-021 |
| FD-06 | Password policy | Approved 2026-12-17 | D-022 |
| FD-07 | Location data retention | Approved with conditions 2026-12-17 | D-023 |
| FD-08 | Approved cancellation balance | Approved 2026-12-17 | D-024 |

FD-07: 90-day demo retention is configurable; production retention still requires legal/regulatory verification.

SYS parameter defaults (token TTLs, cookie/CSRF details, cross-tenant error semantics `404`, tenant-field rejection `400 TENANT_CONTEXT_FORBIDDEN`) are tracked in [[ADR-004-sys-security-parameters]] and the architecture documents.

## 11. Related documents
- [[DECISION-REGISTER]]
- [[KNOWN-ISSUES]]
- [[AGENT-HANDOFF]]
- [[AUTHENTICATION-ARCHITECTURE]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[SRS-LEAVE]]
- [[SRS-ATTENDANCE]]
- [[PERMISSION-MATRIX]]
- [[BACKEND-ARCHITECTURE]]
- [[TEST-STRATEGY]]
- [[INDEX]]
