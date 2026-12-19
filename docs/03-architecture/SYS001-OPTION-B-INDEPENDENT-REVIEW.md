---
id: ARCH-SYS-001-OB-REVIEW
type: system-design
status: proposed
owner: orchestrator
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, identity, option-b, review]
---

# SYS-001 Option B Independent Contract & Security Review

> Read-only review. This document records findings; it does not approve any
> decision, amend D-019 or D-009, or register D-038. TASK-SYS-001 remains BLOCKED.
> SYS1-FD-11 remains NOT APPROVED.

Reviewed: [[SYS001-OPTION-B-CONTRACT-CLOSURE]],
[[SYS001-D019-AMENDMENT-PROPOSAL-V2]], [[SYS001-FOUNDER-DECISION-MATRIX]],
against [[DECISION-REGISTER]] (D-005, D-008, D-009, D-014, D-015, D-017, D-019,
D-022, D-026, D-027, D-029, D-032–D-037), [[AUTHENTICATION-ARCHITECTURE]],
[[DATABASE-DESIGN]], [[API-CONTRACT]], [[ADR-004-sys-security-parameters]],
[[TASK-SYS-001]], [[KNOWN-ISSUES]] (KI-013), and `apps/api/prisma/schema.prisma`.
Repository baseline: `feat/sys-foundation`, HEAD `5b40a8d`.

## Executive assessment
The three documents are internally honest about being proposals, and the decision
matrix correctly separates approved direction from recommendations. However,
the central security argument rests on an identity-equivalence assumption that
has not been approved or validated, the no-oracle claim has not been measured,
and the IP-throttling contract is underspecified. They are useful as a contract
basis but are **not a validated security design**.

Readiness: **NOT READY — SECURITY OR ARCHITECTURE GAPS REMAIN.**

## Critical findings
None (no demonstrated authentication bypass or tenant-isolation break).

## High-priority findings
**H-1 — Lockout-key equivalence is conditional, not guaranteed.**
`HMAC('acct:' || canonical_company_code || ':' || normalized_email)` equals a
`(tenant_id, normalized_email)` budget only if the company code is canonical,
immutable (or every alias maps to one canonical string before keying), and
normalized identically in login, recovery, and lockout. Company-code immutability
and alias policy are explicitly still founder decisions (FD-CC2). The documents
therefore build R1/R2/R3 on an unapproved premise. Additionally, the HMAC secret
storage, rotation, and versioning are not specified anywhere; rotation silently
resets budgets or splits correlation. Atomic counter SQL and lock order are named
but not specified.

**H-2 — The R2 "no enumeration oracle" claim is unmeasured.**
The documents argue uniform responses and one Argon2 verify, but no timing
equivalence protocol exists (sample size, dummy-hash equality, statistical test,
threshold), and cross-bucket probing for aliases/renames is only partially
analyzed. A theoretical argument is not validation.

**H-3 — IP-throttling semantics are underspecified.**
The contract does not state whether the IP check runs before or after credential
verification, whether a valid credential can be blocked by IP exhaustion, how
shared NAT collateral is bounded, how IPv6 `/64` is aggregated, or how
`TRUST_PROXY` is configured. The documents say IP throttling is supplemental and
must not trigger account lockout, but not how that is enforced or tested.

## Medium-priority findings
- **M-1** Lowercasing the local part is an application identity policy, not a
  universally valid email equivalence rule; it can merge distinct mailboxes on
  case-sensitive servers. No read-only collision analysis of existing data was
  performed. `citext` vs `text` remains unresolved.
- **M-2** The proposed company-code format (3–63, `[a-z0-9-]`) was not checked
  against existing data. The development database has zero tenant rows, so
  compatibility cannot be assessed there; other environments are unknown. A
  read-only production-data analysis is required before approval.
- **M-3** The D-019 amendment defines the target contract but not the complete
  transition (client rejection code, deprecation window, integrations inventory).
- **M-4** Retention numbers (30 days post-absolute) are recommendations without
  a security rationale or founder approval; audit retention (365 days) is
  separate.
- **M-5** `RM-08` ("do not use `users.status = LOCKED` for temporary rate
  limiting") is a recommendation that contradicts the wording of AUTH-P-12 as
  written; it needs an explicit contract clarification.
- **M-6** The decision matrix's `RM-03` lock key depends on `FD-CC2`, which is
  unapproved; the matrix should show that dependency inline.
- **M-7** The AuthGuard/ALS split is asserted but not reconciled with
  AUTHENTICATION-ARCHITECTURE §4.2 (which says AuthGuard stores the principal in
  ALS). SYS-002 ownership needs an explicit architecture note.

## Unsupported claims
- "R1/R2/R3 can be satisfied" is a conditional argument, not a guarantee. The
  closure document says so in places, but the claim is stronger than the evidence.
- "No enumeration oracle" is not measured for timing or alias probing.
- "Email normalization" is proposed without data analysis.
- "Company code is authoritative" is a recommendation; DATABASE-DESIGN still says `slug`.
- "IP throttling is supplemental" is asserted without an ordering/enforcement contract.

## Contradictions
| Source | Existing | Conflicting | Recommended resolution | Founder? |
|---|---|---|---|---|
| DATABASE §4.1 vs schema/API | `slug` | `company_code` | Choose `company_code` for login; reconcile doc | Yes |
| DATABASE §4.2 vs schema | `citext` | `text` | Normalize + functional unique index or citext | Yes |
| D-019 vs Option B | code optional | code mandatory | D-019 amendment | Yes |
| AUTH-P-11 | "10 failures" | 10th attempt | Clarify wording | Yes |
| DATABASE §7 vs trigger route | `SET NULL` | `NO ACTION` + trigger | Update §7 or use column-list SET NULL | Yes |
| AUTH §4.2 vs TASK-SYS-001 | AuthGuard stores in ALS | SYS-001 excludes tenant context | SYS-001 sets `req.principal`; SYS-002 ALS | Clarify |
| TASK-SYS-001 file scope | sessions only | tenant status, auth_attempts | Update scope if approved | Yes |

## Security assumptions (must hold and be tested)
1. Canonical company code is immutable or fully alias-mapped before keying.
2. `normalizeEmail` is idempotent and used on every write and lookup.
3. The HMAC secret is stored securely and rotation is coordinated.
4. Counter updates are atomic and the lock order is fixed.
5. IP derivation uses a correctly configured trusted-proxy boundary.
6. Dummy Argon2 uses exactly the real parameters, and query shapes are equal.
7. Error bodies, headers, and `Retry-After` are uniform across resolution paths.
8. Sessions are tenant-bound and refresh validates the row tenant.
9. Tenant/user status is checked on every refresh and protected request.

## Required corrections
1. Restate R1/R2/R3 as **conditionally argued, not validated**, in all three documents.
2. Specify HMAC secret storage, rotation, and versioning.
3. Specify atomic counter SQL and the total lock order.
4. Define the IP check ordering and prove IP throttling cannot set account lockout.
5. Define the timing-equivalence protocol with parameters and thresholds.
6. Decide `company_code` immutability/alias policy (founder) or key by `tenant_id` after resolution with a uniform pre-resolution bucket.
7. Reconcile `slug`/`company_code` and `citext`/`text`.
8. Perform a read-only data compatibility analysis before the code/email format decisions.
9. Clarify `LOCKED` semantics.
10. Define the D-019 client transition.

## Recommended technical decisions
- Make the company code the canonical, immutable tenant login identifier (no aliases) **or** map every alias to one canonical string before keying. This is the only way the HMAC key is provably equivalent to the tenant identity. Founder decision.
- Keep the account-wide bucket per identity; keep the IP bucket separate and supplemental.
- Normalize email with one function; add a functional unique index decision separately.
- Use database time sampled once after locks for security comparisons.
- Do not claim R1/R2/R3 resolved until executed tests exist.

## Founder decisions still required
D-019 amendment; company-code immutability/alias policy; email normalization and index; lockout threshold interpretation; session retention; within-tenant lockout DoS acceptance; tenant-status ownership/behavior; `auth_attempts` ownership; dependency selection; implementation authorization (NOT APPROVED).

## Final readiness assessment
**NOT READY — SECURITY OR ARCHITECTURE GAPS REMAIN.**
The D-019 proposal is **not** ready for founder review as a finalized contract. It is ready for founder review as a *proposal with explicit open decisions* after the required corrections above (especially H-1–H-3) are made.

## Related documents
[[SYS001-OPTION-B-CONTRACT-CLOSURE]], [[SYS001-D019-AMENDMENT-PROPOSAL-V2]],
[[SYS001-FOUNDER-DECISION-MATRIX]], [[DECISION-REGISTER]],
[[AUTHENTICATION-ARCHITECTURE]], [[DATABASE-DESIGN]], [[TASK-SYS-001]],
[[KNOWN-ISSUES]].
