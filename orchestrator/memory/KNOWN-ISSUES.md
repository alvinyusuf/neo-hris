---
id: KNOWN-ISSUES
type: persistent-memory
status: draft
owner: orchestrator
updated: 2026-12-29
tags: [issues, risks, memory]
---

# Known Issues and Open Investigations

## Refresh transport and rollout (2026-12-29)

Batch 3C.1c local regressions close the three previous catalogue failures under D-057 and D-058, and remote CI is verified on the exact founder-pushed SHA (run 52439959373, 4/4 jobs PASS). Batch 3C.2 probes (CSRF cookie lifetime, logout ordering, cross-tenant mutations, rollback, sensitive-data/audit) are in progress under [[TASK-QA-001]]. A delayed Web response can restore a historical HttpOnly cookie. Within grace, eligible recovery returns its committed successor. Outside grace, reuse may revoke the family and require sign-in again. The rollout requires all readers to receive the new key before activation and old writers to drain. See [[TASK-QA-001#Batch 3C.1c AUTH-P-10 and Manager scope]].

## Historical release adjudication (2026-12-28)

- Batch 3C.1 fixed the High protected-access defect locally. AUTH-P-10 refresh issuance remains release-relevant: five probes reproduced successor divergence, sliding expiry acceptance, and inactive user or tenant acceptance during grace. See [[TASK-QA-001#Batch 3C.1 session security and contract adjudication]].
- D-031 Manager detail-only scope and AUTH-P-10 concurrent refresh grace differ from existing tested behavior. See the precise assertions and impacted IDs in [[QA-SCENARIO-TRACEABILITY#Defects and contract differences]].
- Malformed permission metadata was reproduced and fixed locally. Guard tests now verify fail-closed behavior, and the insert-only fixture path has permanent safety coverage. See [[TASK-QA-001#Prioritized traceability and negative coverage (2026-12-28)]].

## Stabilization priorities (2026-12-23)

| Finding | Disposition | Next evidence |
|---|---|---|
| CI Node typecheck | Confirmed failure in GitHub Actions with missing Prisma Client exports. | Verify generation order and rerun the quality gate. See [[TASK-QA-001#Post-merge CI evidence]]. |
| Web attendance employee identity | Resolved locally with permission-gated, tenant-scoped name and NIP in both Web tables. | Verify the next GitHub Actions run after founder push. See [[TASK-QA-001#Web attendance identity (2026-12-24)]]. |
| F-11 through F-13 | Resolved locally in batch 1. All three reproduced before the fix and passed afterward. | Keep deterministic cases in the Flutter suite. See [[TASK-QA-001#Stabilization batch 1 (2026-12-24)]]. |
| F-14, F-15, F-18 | Residual launcher limitations pending focused verification. | Record reproducible results for the relevant launcher and platform paths. |

## Historical issue index (2026-12-18)

The Flutter SDK blocker KI-012 is superseded by physical Android UAT and a successful merged-commit Flutter CI job. The session schema fields and unique hash cited in KI-013 are present in the merged Prisma schema. Runtime assurance is tracked in [[TASK-QA-001]].

A concise index of unresolved issues. Detailed issue/task records remain the source of truth.

## Open items
| ID | Type | Summary | Severity | Status | Owner | Next action | Source |
|---|---|---|---|---|---|---|---|
| KI-001 | Documentation inconsistency | RESOLVED 2026-12-18: `HRIS-basic-knowledge` v0.4 lists the four MVP roles and marks Super Admin as a deferred platform role | Low | Resolved | PM | None | [[HRIS-basic-knowledge]] |
| KI-002 | Residual security verification | D-032 approved ADR-004 defaults as the MVP baseline; Argon2id benchmark and production security review remain; production audit/location retention needs legal verification | Medium | In review | SA/founder | Benchmark and legal review before production | [[ADR-004-sys-security-parameters]] |
| KI-003 | API contract gap | EMP field set resolved; remaining TODOs: permission naming, status enums, pagination details | Medium | Partially resolved | SA/BA | Resolve before module implementation | [[API-CONTRACT]] |
| KI-004 | Requirements gap | Attendance/leave open questions (OQ-ATT/LEV) remain | Medium | Open | BA/founder | Resolve before implementing dependent behavior | [[SRS-ATTENDANCE]] |
| KI-005 | Review reconciliation | H-1 and H-2 resolved; independent re-check found no High; residual Low metadata items | Low | In review | orchestrator | Optional metadata cleanup | [[AGENT-HANDOFF]] |
| KI-009 | Authorization decision | RESOLVED by D-029: HR Admin uses `user:provision` (Employee only); Company Admin keeps `user:manage` on separate surfaces | High | Resolved | founder/BA/SA | None | [[SRS-EMPLOYEE]] |
| KI-010 | Business rule | D-030 defers status transitions/rehire; D-031 limits Manager to detail-only in Slice 1; later list scope remains open (OQ-EMP-12) | Medium | Deferred | BA/founder | Revisit after Slice 1 | [[SRS-EMPLOYEE]] |
| KI-011 | Environment blocker | RESOLVED 2026-12-18: Docker daemon available; PostgreSQL 16.16 started; migration applied | High | Resolved | orchestrator/be | None | [[DEVELOPMENT]] |
| KI-012 | Environment blocker | Flutter/Dart SDK is not installed; mobile analyze/test cannot execute | High | Open | mobile-engineer | Install Flutter SDK | [[DEVELOPMENT]] |
| KI-013 | Schema gap | `sessions.refresh_token_hash` has no unique index; `absolute_expires_at`/`rotated_at` absent pending TASK-SYS-001 implementation | Medium | Open | be/sa | Add in TASK-SYS-001 migration | [[DATABASE-DESIGN]] |
| KI-008 | Privacy consistency | RESOLVED by D-033: `sessions.ip_hash` and audit `ip_hash` use the same keyed HMAC-SHA-256; no raw IP persisted | Low | Resolved | SA | None | [[DATABASE-DESIGN]] |
| KI-006 | Security contract conflict | Temporary-password delivery reconciled and independently verified (admin-supplied, 204, never returned/logged) | High | Resolved | SA/BE | None | [[AUTHENTICATION-ARCHITECTURE]] |
| KI-007 | Business rule conflict | Pending release on rejection/cancellation reconciled and independently verified in SRS, backend, and database docs | High | Resolved | BA/BE/SA | None | [[SRS-LEAVE]] |
| KI-014 | Documentation inconsistency | Batch 3C.2 §6 (BA): TEST-STRATEGY TC-AUD-002/§8 wording conflicts with aligned current texts (ADR-004 AUD-P-02; DATABASE §4.4; BACKEND §8.10 — catalogue cites §8.7): SYSTEM = actor_type=SYSTEM + null actor_user_id + descriptive action, never synthetic UUID. USER attribution unaffected/separately tested | Medium | Open | SA via orchestrator | SA CONFIRMED aligned reading (Batch 3C.2 §6, within D-032 — no new approval); catalogue wording/citation corrected. TC-AUD-002 stays BLOCKED until QA records SYSTEM-writer test evidence (attendance purge / auth revocation paths; AuditService.purge() emits no row itself) | [[QA-SCENARIO-TRACEABILITY]] |
| KI-015 | Release gating | Batch 3C.2 §6 classification of five BLOCKED scenarios (all remain BLOCKED; M2/M3/M5 untouched): TC-ATT-013 + TC-LEV-033 can-ship-behind-default-with-risk-note (demo RC), must-resolve pre-commercial; TC-ATT-018 can-ship-with-risk-note (trivial to close); TC-AUD-002 must-resolve pre-RC by SA/QA reconciliation (KI-014); TC-EMP-037 deferrable-post-MVP | Medium | Open | founder via orchestrator | Founder decisions via orchestrator using BA Option A/B wordings recorded in traceability; no decision closed by classification | [[QA-SCENARIO-TRACEABILITY]] |
| KI-016 | Security defect | Batch 3C.2 §2 F1: Web refresh never re-issued `csrf_token` (eligible sessions lost refresh/logout after login+7d). Fixed locally: same-value CSRF re-issued on successful Web refresh with `Expires = refreshExpiresAt`; no 403/401/503 cookie mutation. | Medium | Resolved locally (pending CI on new SHA + reviewer) | be/orchestrator | Verify in next Actions run after founder push; reviewer confirms. | [[TASK-QA-001]] |
| KI-017 | Security defect | Batch 3C.2 §2 F2: logout cleared cookies before revocation completed. Fixed locally: clear headers sent only after successful revocation. | Medium | Resolved locally (pending CI on new SHA + reviewer) | be/orchestrator | Verify in next Actions run after founder push; reviewer confirms. | [[TASK-QA-001]] |
| KI-018 | Audit defect | Batch 3C.2 §5 D-052: self password change wrote zero audit rows. Fixed locally: `auth.password.changed` + per-family `auth.session.revoked` (reason/count) recorded inside change transaction; secrets-free. | Medium | Resolved locally (pending CI on new SHA + reviewer) | be/orchestrator | Verify in next Actions run after founder push; reviewer confirms. | [[TASK-QA-001]] |
| KI-019 | Audit defect | Batch 3C.2 §5 (SA ruling): auth lifecycle audit rows absent — login success/failure + logout required by SECURITY §8:104 / AUTH §9:443-448 / §4.5:257-259 (logout audit inside revocation tx); token-refresh rows also listed but policy-laden (volume/365d retention vs D-057 grace-recovery no-write). `auth_attempts` ledger (30-day, lockout) is not an equivalent audit trail. Caveat: lists live in proposed docs; D-032 baselines fields/integrity only — founder confirmation requested. Attendance clock audit NOT required (no defect) | Medium | Open | founder via orchestrator → be wave-2 | Founder decision on login/logout wave-2 + refresh direction (via orchestrator); then BE fixes + QA TC-AUD-004/009 auth sub-scope tests; refresh deferred as named follow-up unless founder directs otherwise | [[TASK-QA-001]] |
| KI-019-status | Batch 3C.2 §5 founder decision (2026-12-29): login success/failure + logout audit rows REQUIRED → fix-now wave-2 (logout audit inside revocation transaction per AUTH §4.5; login audit success/failure with D-051 attempt ordering preserved; fields/actor per AUTH §9; secrets never). Token-refresh audit DEFERRED pending founder decision (volume/365d retention vs D-057 grace-recovery no-write). Attendance clock audit NOT required (PASS-scoped-to-atomicity). Founder decision recorded via question flow; no new decision registered. | Medium | Open | founder via orchestrator → be wave-2 | Be wave-2 login+logout audit; refresh named follow-up; TC-AUD-004 login sub-scope and TC-AUD-009 auth commit clause go green post-fix+evidence; attendance sub-scope remains PASS-scoped

## Rules
- Include only verified issues, risks, or explicit documentation gaps.
- Do not mark defects fixed without test/evidence.
- Link to detailed issue/task and relevant code/test evidence.
- Resolve this index only after the canonical issue/task record is updated.
