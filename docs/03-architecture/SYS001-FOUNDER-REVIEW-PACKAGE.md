---
id: KNOW-SYS-001-FOUNDER-REVIEW
type: decision-matrix
status: proposed
owner: orchestrator
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, founder-review, option-b]
---

# SYS-001 Option B Founder Review Package

> Consolidated review. Nothing here is approved unless it appears in "Confirmed Founder
> Decisions". D-019 and D-009 are unchanged. D-038 is NOT registered. SYS1-FD-11 is
> NOT APPROVED. Implementation is NOT AUTHORIZED. TASK-SYS-001 remains BLOCKED.

Baseline documents: [[SYS001-OPTION-B-CONTRACT-CLOSURE]],
[[SYS001-D019-AMENDMENT-PROPOSAL-V2]], [[SYS001-FOUNDER-DECISION-MATRIX]],
[[SYS001-OPTION-B-INDEPENDENT-REVIEW]], [[SYS001-SECURITY-GAP-CLOSURE]],
[[SYS001-FOUNDER-DECISION-MATRIX-V2]].

## A. Executive summary
**Why Option B:** with one email potentially mapping to several tenants, strict account-wide lockout (R1), no enumeration oracle (R2), and no cross-tenant lockout DoS (R3) were shown to conflict across V16–V18. Option B makes credentials tenant-owned and the company code mandatory, so the account-wide bucket is tenant-specific and computable before resolution. Multi-tenant employment is preserved as separate accounts.

**Already approved:** only the Option B direction, distinct per-tenant credentials, strict account-wide lockout, multi-tenant employment support, and the rejection of C5/SYS1-FD-19/20/21.

**Undecided:** the D-019 amendment, mandatory company code, company-code immutability/aliases, email normalization and DB strategy, lockout threshold interpretation, retention, within-tenant lockout DoS acceptance, tenant-status/`auth_attempts` ownership, IP cap and IPv6 `/64`, timing margin, dependencies, and implementation authorization.

**Why implementation is blocked:** D-019 is unchanged; no test has been executed; KI-013 is open; no auth libraries exist; the contract is conditional.

**Security assurance level:** contract analysis only. R1/R2/R3 are conditionally argued, not validated.

## B. Confirmed founder decisions (only these)
- Option B as the architectural direction (distinct per-tenant credentials).
- Strict account-wide lockout remains mandatory.
- Multi-tenant employment remains supported.
- C5 and SYS1-FD-19/20/21 are NOT approved.
- D-019 is unchanged; D-038 is not registered; SYS1-FD-11 is not approved; implementation is not authorized; TASK-SYS-001 is BLOCKED.
No other decision is approved.

## C. Recommended architecture (all details are proposals)
- **Identity:** `(tenant_id, normalized_email)`; one account per tenant; multiple accounts per person allowed; no global person entity. `users.employee_id` links the tenant employee.
- **Company code:** mandatory at login for web, mobile, and API (proposal); canonical ASCII `[a-z0-9-]`, 3–63, case-insensitive, immutable or alias-mapped (proposal).
- **Tenant identifier:** `company_code` canonical for login (proposal); `slug` remains display/URL if retained; [[DATABASE-DESIGN]] §4.1 conflict must be reconciled.
- **Email normalization:** trim, NFC, IDNA domain, lowercase local part for comparison, no dot/plus stripping (proposal); one function everywhere.
- **Account-wide lockout:** bucket `HMAC('acct:' || canonical code || ':' || normalized email)`; 5/15 min, 10th-attempt 15-min block, 20/15 min IP (parameters from AUTH-P-11; the 10-failures vs 10-attempts interpretation is unresolved).
- **HMAC keys:** versioned rows, all active versions retained through rotation (proposal).
- **Atomic counters:** one increment per attempt, threshold on the returned value, atomic block/reset, DB authority, fail closed (proposal).
- **Password recovery:** company code mandatory, generic responses, tenant-bound single-use token, all target families revoked (proposal).
- **Session isolation:** tenant-owned sessions; refresh reads the row tenant and validates `tid`/`sub`; reuse revokes the family.
- **Employee lifecycle:** new account per tenant; transfer creates a new account and deactivates the old (proposal); termination revokes.
- **Network throttling:** independent IP layers only; IP controls never create/reset/split account lockout (proposal).

## D. Security assurance
**No security test has been executed.**

| Requirement | Security argument | Assumptions | Contract status | Test spec | Validation evidence | Residual risk |
|---|---|---|---|---|---|---|
| **R1 strict account-wide lockout** | One bucket per tenant identity when the code is canonical/immutable | Immutability or alias mapping; atomic store | Conditionally defined | T-H1-1…4 | None | Within-tenant lockout DoS; split budget if aliases unmapped |
| **R2 no enumeration oracle** | Uniform responses, one Argon2 verify, uniform bucket | Argon2 dominates; normalization shared | Conditionally defined | T-H2-1…6 | None | Timing not proven; recovery/alias probing |
| **R3 no cross-tenant lockout DoS** | Tenant (code) is in the bucket key | Canonicalization consistent | Conditionally defined | T-H3-1…4 | None | Coarse IP cap under NAT; company-code guessing |
R1/R2/R3 remain **conditional**. No claim of validation.

## E. Founder decisions required
Each entry: (1) ID, (2) statement, (3) recommended default, (4) reason, (5) if approved, (6) if rejected/deferred, (7) dependencies, (8) blocks D-019?, (9) blocks implementation?

**FF-01 D-019 amendment.** (2) Amend D-019 to require company code and define per-tenant identity. (3) Approve. (4) Removes the ambiguity that makes R1/R2/R3 incompatible. (5) Contract becomes implementable subject to tests. (6) The conflict persists and implementation stays blocked. (7) FF-02/03. (8) Yes. (9) Yes.

**FF-02 Mandatory company code.** (2) Require the code on login for all clients. (3) Approve with a transition period. (4) It selects the tenant credential namespace. (5) Breaking client change. (6) Email-only fallback reintroduces ambiguity. (7) FF-01. (8) Yes. (9) Yes.

**FF-03 Company-code immutability/aliases.** (2) Decide whether the code is immutable and how renames/aliases behave. (3) Immutable, no aliases; display name and slug may change. (4) Any unmapped alias splits the lockout budget. (5) Stable identity. (6) Alias mapping must be implemented and tested. (7) FF-02. (8) Yes. (9) Yes.

**FF-04 Email normalization and DB strategy.** (2) Approve one normalization and whether to enforce case-insensitive uniqueness. (3) Normalize everywhere; decide a functional unique index separately. (4) `text` and `citext` are not equivalent. (5) DB-level guarantee. (6) Enforcement depends on write paths. (7) Schema approval. (8) Yes. (9) Yes.

**FF-05 Lockout threshold interpretation.** (2) Decide 10 credential failures vs 10th counted attempt. (3) 10th counted attempt, documented. (4) The 5-attempt limit otherwise makes 10 unreachable. (5) Deterministic AC-10. (6) AUTH-P-11 wording remains ambiguous. (7) QA/ADR-004. (8) No. (9) Yes.

**FF-06 Session retention.** (2) Approve retention after absolute expiry. (3) 30 days, CLI + external scheduler. (4) Bounded investigation window; anchor preserved. (5) Cleanup contract. (6) Retention stays open and cleanup cannot be accepted. (7) SYS1-FD-04/05. (8) No. (9) No (cleanup only).

**FF-07 Within-tenant lockout DoS acceptance.** (2) Accept the residual that an attacker can lock a victim account in a tenant. (3) Accept with notification and admin unlock. (4) It is inherent to strict account-wide lockout. (5) Residual is recorded. (6) Residual remains unaccepted. (7) Product. (8) No. (9) Yes.

**FF-08 Tenant status ownership.** (2) Decide which task owns `Tenant.status`. (3) SYS-001. (4) Authentication enforces it. (5) Migration B in SYS-001 scope. (6) Tenant-status behavior cannot be tested. (7) SYS1-FD-14. (8) No. (9) Yes.

**FF-09 `auth_attempts` ownership.** (2) Own the limiter table and its registry exemption. (3) SYS-001, global security table. (4) It is pre-auth and keyed by HMAC. (5) Migration C is defined. (6) No persistent limiter. (7) SYS1-FD-18. (8) No. (9) Yes.

**FF-10 Coarse IP rate limit.** (2) Approve the pre-verification request cap. (3) 100/15 min (proposed). (4) Bounds CPU under attack. (5) NAT blocking under attack is accepted. (6) Only the failed-attempt cap remains. (7) FF-11. (8) No. (9) Yes.

**FF-11 IPv6 `/64` policy.** (2) Aggregate IPv6 IP buckets by `/64` or accept evasion. (3) `/64`. (4) Prevents trivial rotation. (5) Shared-prefix collateral. (6) Rotation residual documented. (7) FF-10. (8) No. (9) Yes.

**FF-12 Timing-equivalence margin.** (2) Accept the statistical protocol and margin. (3) ±3 ms median-difference CI, p95 ±10 ms. (4) Makes R2 measurable. (5) R2 evidence standard. (6) R2 remains unmeasured. (7) Harness. (8) No. (9) No (evidence).

**FF-13 Dependency approval.** (2) Approve `@node-rs/argon2`, `@nestjs/jwt`, dev `supertest`, `@nestjs/testing`, `@types/supertest`. (3) Approve at implementation. (4) Required capabilities. (5) Increment can start when authorized. (6) No auth code. (7) SYS1-FD-10. (8) No. (9) Yes.

**FF-14 Implementation authorization.** (2) Authorize Increment A/B. (3) **NOT APPROVED.** (4) Contract and tests are not validated. (5) Implementation could begin under gates. (6) TASK-SYS-001 stays BLOCKED. (7) FF-01…13. (8) No. (9) Yes.

## F. Deferred to implementation planning
Secret-management provider; HMAC rotation runbook; database transaction/SQL implementation; concrete infrastructure rate-limit values beyond AUTH-P-11; monitoring thresholds; test harness and libraries; operational retention values; CAPTCHA/proof-of-work evaluation.

## G. Dependency and authorization gates
| Gate | Dependency | Status |
|---|---|---|
| Contract approval | FF-01…12 | Pending |
| KI-013 session migration | TASK-SYS-001 migration | Open (Medium) |
| SYS-002 tenant context/ALS | TASK-SYS-002 | Backlog; SYS-001 may precede it via AuthRepository |
| `auth_attempts` storage | FF-09 / DATABASE-DESIGN update | Pending |
| Auth libraries | FF-13 | Not installed |
| HTTP test harness | Implementation planning | Not present |
| Secret management | Implementation planning | Not present |
| Implementation planning authorization | Separate founder gate | Not granted |
| Implementation authorization | FF-14 | **NOT APPROVED** |
| Test execution authorization | Follows implementation authorization | Not granted |

## H. Technical consistency checks
- No recommendation is presented as founder-approved: **pass** (all are labeled proposals/pending).
- H-1 remains partially addressed: **confirmed** (immutability/alias policy and key-version operations are open).
- H-2 remains specification-only: **confirmed** (no timing test executed).
- H-3 is contractually specified but unvalidated: **confirmed**.
- R1/R2/R3 remain conditional: **confirmed**.
- Timing thresholds are proposed project defaults, not external standards: **confirmed**.
- HMAC rotation preserving active lockout state is a contract requirement, not implemented: **confirmed**.
- IP throttling cannot replace or modify account-wide lockout: **contract stated**, not tested.
- No numerical parameter is silently approved: **confirmed**.
- D-019 is unmodified: **confirmed**.

**Contradictions between sources (not silently chosen):** `slug` vs `company_code`; `citext` vs `text`; D-019 optional vs mandatory code; AUTH-P-11 "10 failures" vs 10th attempt; DATABASE §7 `SET NULL` vs trigger route; AuthGuard/ALS ownership; TASK-SYS-001 file scope; KI-013 owner notation.

## I. Recommendation
**One recommended disposition:** approve Option B as the identity direction (already done), then approve FF-01 through FF-12 as one coherent package with the recommended defaults, explicitly accepting the within-tenant lockout DoS (FF-07), the coarse-IP NAT trade-off (FF-10), and the `/64` aggregation (FF-11); defer FF-13 to implementation planning and keep FF-14 NOT APPROVED until the contract has executed test evidence.

The orchestrator **cannot safely decide** FF-03 (identity policy), FF-04 (DB strategy), FF-06 (retention), FF-07 (risk acceptance), FF-08/09 (ownership), or FF-14 (implementation). These require the founder.

## Related documents
[[SYS001-OPTION-B-CONTRACT-CLOSURE]], [[SYS001-D019-AMENDMENT-PROPOSAL-V2]],
[[SYS001-FOUNDER-DECISION-MATRIX]], [[SYS001-OPTION-B-INDEPENDENT-REVIEW]],
[[SYS001-SECURITY-GAP-CLOSURE]], [[SYS001-FOUNDER-DECISION-MATRIX-V2]],
[[DECISION-REGISTER]], [[TASK-SYS-001]], [[AUTHENTICATION-ARCHITECTURE]],
[[DATABASE-DESIGN]], [[API-CONTRACT]], [[KNOWN-ISSUES]].
