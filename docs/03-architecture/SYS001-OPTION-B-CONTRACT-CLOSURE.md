---
id: ARCH-SYS-001-OB-CLOSURE
type: system-design
status: proposed
owner: SA
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, identity, tenant, option-b]
---

# SYS-001 Option B Contract Closure

> Proposal and analysis only. Option B is approved as an architectural **direction**
> (founder, 2026-12-19). D-019 is unchanged, D-038 is not registered, SYS1-FD-11 is
> not approved, and implementation is not authorized. TASK-SYS-001 remains BLOCKED.

## 1. Sources inspected
- Repository `feat/sys-foundation`, HEAD `5b40a8d` (working tree also contains the uncommitted TASK-DB-002 changes).
- [[DECISION-REGISTER]] D-005, D-008, D-009, D-014, D-015, D-017, D-019, D-022, D-025, D-026, D-027, D-029, D-032, D-033, D-034, D-035–D-037 (status `approved`; no D-038).
- [[AUTHENTICATION-ARCHITECTURE]] (`proposed`; §4, §5, §7, §8).
- [[DATABASE-DESIGN]] (`proposed`; §4.1 tenants, §4.2 users, §4.3 sessions, §6.1/§6.2, §7).
- [[API-CONTRACT]] (`proposed`; §2, §3, §4, §7).
- [[ADR-004-sys-security-parameters]] (`proposed` document, parameter baseline approved by D-032).
- [[PERMISSION-MATRIX]], [[SRS-EMPLOYEE]], [[TASK-SYS-001]], [[KNOWN-ISSUES]] (KI-013).
- `apps/api/prisma/schema.prisma` (Session, User, Tenant models).
- Working artifacts (temporary): Option B contract analysis, D-019 amendment proposal v1, founder review summary, final disposition.

## 2. Approved vs proposed
**Founder-approved:** Option B as the architectural direction; distinct per-tenant credentials; strict account-wide lockout mandatory; multi-tenant employment supported; C5 rejected; SYS1-FD-19/20/21 not approved.
**Not approved:** every detail below (canonicalization, normalization, lockout threshold interpretation, recovery contract, transfer rules, retention numbers, D-019 amendment, implementation).

## 3. Identity model
`Authentication Identity = (tenant_id, normalized_email)`.
- `User` belongs to exactly one tenant and owns credentials, sessions, lockout state, and recovery tokens for that tenant identity.
- `Employee` is tenant-owned HR data; `users.employee_id` links the account to at most one employee in the same tenant.
- One person may hold several accounts (one per tenant). No global person entity is introduced; existing architecture has none.
- Credentials and employee records are separate concepts.
- Email uniqueness stays `UNIQUE (tenant_id, email)`; global uniqueness is not required.
- Existing constraints are sufficient for tenant-scoped identity. Future schema work (not implemented): case-insensitive email enforcement, company-code canonicalization, KI-013 session fields.

## 4. A. Company-code canonicalization
Evidence: `schema.prisma` uses `companyCode @unique @map("company_code")`; [[DATABASE-DESIGN]] §4.1 defines `slug`; [[API-CONTRACT]] §2 uses company code and §10 exposes `slug` read-only.
Recommended contract:
- Authoritative login identifier: `company_code` (not `slug`). `slug` remains a display/URL identifier if the product keeps it; the documents must be reconciled later.
- Canonical form: trim; case-insensitive comparison; ASCII lowercase `[a-z0-9-]`, 3–63 characters; stored canonical value; `UNIQUE` on the canonical value.
- Whitespace: trimmed; internal whitespace rejected.
- Aliases/historical identifiers: **not accepted at authentication** unless explicitly mapped to the canonical code before key derivation. Recommended: no aliases; a company-code rename is a new login identity unless a documented alias map exists.
- Change/rename: founder decision; if allowed, aliases must resolve to one canonical string before lockout keying so budgets cannot split.
- Deleted/suspended/unknown tenants: suspended still resolves (login returns 403 after password); unknown returns the generic 401 with dummy work.
- No response may reveal tenant membership or account existence.

## 5. B. Email normalization
Evidence: [[DATABASE-DESIGN]] §4.2 specifies `citext`; `schema.prisma` uses `String` (`text`) with a case-sensitive `UNIQUE (tenant_id, email)`.
These are **not equivalent**: `citext` gives database-level case-insensitive uniqueness; `text` does not.
Recommended contract (`normalizeEmail` used on every write and lookup):
- trim; Unicode NFC only (no NFKC, no whole-address case folding);
- split at the last `@`;
- domain: lowercase, IDNA ASCII (punycode), reject invalid;
- local part: lowercase for comparison (documented product choice; RFC 5321 technically allows case sensitivity); no dot or plus-tag stripping;
- store the normalized value; no separate display column in Slice 1.
Uniqueness boundary: tenant-scoped. Registration, login, and recovery use the same function.
Database compatibility: with `text`, enforcement depends on every write path. Recommended durable fix: a functional unique index `(tenant_id, lower(email))` (or `citext`) as a separate approved schema decision. No index is approved now.
Migration implications: none for data if all writes normalize; a functional index would require checking existing duplicates.

## 6. C. Lockout semantics
Established parameters (ADR-004 AUTH-P-11, approved baseline D-032): 5 attempts / 15 min per account; 20 / 15 min per IP; 15-minute lockout after 10 failures; no permanent lock.
Recommended interpretation:
- The lockout counter increments on every attempt that is not an authenticated success, including denied attempts 6–9, and the 10th sets `blocked_until = now + 15 min` and is rejected (`429`).
- Attempts 1–5 verify the password; 6–9 return `429` without verification; 10 sets the block; >10 is defensively blocked.
- The triggering attempt is rejected.
- Reset: a successful authentication clears only that tenant identity's counter. Because the bucket is tenant-specific in Option B, this cannot weaken another tenant.
- Concurrent requests: atomic upsert/row lock; one increment per attempt.
- Lock expiration: after `blocked_until`, a fresh window applies; the stale count row must not re-lock.
- Distributed: the account-wide counter is shared across instances in PostgreSQL.
**This interpretation changes AUTH-P-11's wording from "10 failures" to "10 attempts" and is NOT approved.** It is the only interpretation that makes the 10-failure lockout reachable after the 5-attempt rate limit. Founder/QA must confirm.

## 7. D. Pre-resolution lockout identity (adversarial review)
Keys:
- Account: `HMAC(secret, 'acct:' || canonicalCompanyCode || ':' || normalizedEmail)`.
- IP: `HMAC(secret, 'ip:' || canonicalIp)`.
Comparison with `(tenant_id, normalized_email)`:
- `tenant_id` is functionally determined by the canonical company code (tenant unique). Using the canonical code is equivalent **iff** the code is canonical and immutable and aliases resolve before keying. If aliases or renames exist without mapping, budgets split and an attacker can obtain extra attempts.
- Known vs unknown codes: an unknown code derives a bucket that no tenant owns; locking it harms no tenant. Responses are identical (`429` with `Retry-After`) because the bucket exists for any code.
- Known vs unknown emails: the bucket is keyed only by code+email; a non-existent email locks the same-shaped bucket as an existing one.
- Cross-bucket probing: exhausting code X then testing code Y reveals only whether X and Y canonicalize to the same string (alias equality), not whether a tenant exists, provided aliases are mapped and responses are uniform. Different strings always produce different buckets.
- Normalization collisions: HMAC input uses explicit delimiters and canonical forms; `code`/`email` are canonicalized first.
- Bypass: no alternate representation (case, whitespace, alias) may map to a different canonical string. Proven by an idempotent normalization function and a DB unique constraint on the canonical code.
- Timing: same query shape and one Argon2 verify (real/dummy).
- Concurrent requests: atomic upsert.
- Reset: only the same code+email bucket.
- Distributed attacks: the per-identity cap holds regardless of IPs.
Conclusion: **R1/R2/R3 can be satisfied under Option B if and only if the company code is canonical, immutable (or alias-mapped), and the same normalization is used everywhere.** This is a conditional security argument, not executed validation. Required adversarial tests: alias/case/whitespace variants share one budget; unknown code and unknown email have identical observable behavior; cross-tenant locks independent; concurrent attempts cannot exceed the cap.

## 8. E. Password recovery
Recommended:
- Company code mandatory on forgot-password.
- Unknown tenant and unknown email: identical generic response and dummy work; never reveal existence.
- Verification token bound to `(tenant_id, user_id)`, single-use, short-lived, hashed at rest.
- Reset revokes all target families in that tenant, sets `must_change_password`; `204` for admin reset, no secret returned.
- Cross-tenant recovery isolation: a token for tenant A is invalid in tenant B; responses never mention another tenant.
- Email delivery is deferred in the MVP (admin-assisted reset remains D-014/D-017).

## 9. F. Employee transfer and lifecycle
- Joining a second tenant: create a separate `Employee` and `User` in that tenant; link via `users.employee_id`.
- Leaving/termination: deactivate the tenant account, revoke its sessions and refresh tokens.
- Transfer: recommended create a new account in the target tenant and deactivate the old one; do not move `tenant_id` on a live account (breaks sessions/history). Founder decision.
- Rehire: reactivate the same tenant account if policy allows, else new account; revoke old sessions.
- Deactivated accounts: cannot authenticate; sessions revoked.
- Credential recovery: only in the owning tenant.
No global person entity.

## 10. G. Session retention and cleanup
- Security retention: keep at least the family anchor row until `absolute_expires_at` for reuse detection; revoked/expired rows are retained for investigation.
- Audit retention: 365 days, configurable (D-026/AUD-P-04), separate from session rows.
- Operational cleanup: recommended delete session rows after `absolute_expires_at + 30 days`, SYS-001-owned CLI, external scheduler, tenant-scoped batches (SYS1-FD-04/05 pending).
- KI-013 migration adds the anchor/rotation fields this depends on.
- Unresolved numeric parameters: post-cap retention (30 days proposed), cleanup schedule, batch size.

## 11. H. Within-tenant lockout DoS
An attacker who knows a victim's code+email can lock that account for 15 minutes. Strict account-wide lockout makes this inherent. Mitigations that do not weaken it: notify the user, offer an admin unlock, keep the lock bounded (15 min), add IP limits and monitoring. Supplemental controls (CAPTCHA after thresholds) require a founder decision. **Explicit founder acceptance of the residual is required.**

## 12. I. Distributed credential stuffing
Independent per-tenant credentials let an attacker try the same breached password across many tenants. Required supplemental controls (not replacements for account-wide lockout): per-IP rate limits, anomaly detection, audit correlation, alerting, breached-password checks, WAF, and an incident-response runbook. Account-wide lockout remains mandatory per identity.

## 13. Contradiction register
| # | Source | Existing | Conflicting | Impact | Recommended resolution | Founder? | Implementation dependency |
|---|---|---|---|---|---|---|---|
| 1 | DATABASE §4.1 vs schema/API | `slug` | `company_code` | Login identifier ambiguity | `company_code` canonical; `slug` display/URL | Yes (identity) | Docs only now |
| 2 | DATABASE §4.2 vs schema | `citext` | `text` | Case-insensitive uniqueness not enforced | Normalize + functional unique index or citext | Yes | Schema decision |
| 3 | D-019 vs Option B direction | code optional | code mandatory | Breaking login change | D-019 amendment | Yes | API/UI |
| 4 | AUTH-P-11 | 10 failures | 10th attempt interpretation | Lockout reachability | Clarify wording | Yes | Migration/logic |
| 5 | AUTH §4.2 vs TASK-SYS-001 | AuthGuard stores principal in ALS | SYS-001 excludes tenant context | Ownership ambiguity | SYS-001 guard sets `req.principal`; SYS-002 ALS | No (clarification) | Architecture |
| 6 | DATABASE §7 vs proposed trigger | `SET NULL` | `NO ACTION` + trigger | Declared vs actual referential action | Update §7 or use raw column-list | Founder (FD-08) | Migration |
| 7 | TASK-SYS-001 file scope | `schema.prisma (sessions)` | tenant status, auth_attempts | Scope gap | Update task scope if approved | Yes (FD-14/18) | Migration |
| 8 | KNOWN-ISSUES KI-013 owner | `be/sa` | TASK-SYS-001 | Wording only | Keep `be/sa`, tracked by SYS-001 | No | None |

## 14. Security acceptance matrix
| Requirement | Evidence needed | Class |
|---|---|---|
| R1 strict account-wide lockout | Identity-key + concurrency test spec | Test specification prepared; not validated |
| R2 no enumeration oracle | Known/unknown code and email response/timing tests | Test specification prepared; not validated |
| R3 no cross-tenant lockout | Independent tenant lock tests | Test specification prepared; not validated |
| Tenant isolation | Cross-tenant auth/session tests | Contractually defined; not validated |
| Recovery isolation | Cross-tenant recovery tests | Proposed; unresolved |
| Refresh security | Tenant-bound rotation/reuse tests | Contractually defined; not validated |
| Lifecycle security | Transfer/termination/rehire tests | Proposed; unresolved |
| Abuse protection | Distributed credential-stuffing scenarios | Proposed; unresolved |
No test has been executed. Documentation consistency is not runtime proof.

## 15. Remaining dependencies
D-019 amendment; company-code canonicalization and immutability; email normalization/index; lockout wording; tenant-status ownership; `auth_attempts` ownership; session retention; implementation authorization (SYS1-FD-11).

## 16. Authorization status
No repository decision record was modified. TASK-SYS-001 remains BLOCKED. D-038 is not registered. SYS1-FD-11 is NOT APPROVED. Implementation is NOT AUTHORIZED.

## Related documents
[[AUTHENTICATION-ARCHITECTURE]], [[DATABASE-DESIGN]], [[API-CONTRACT]], [[DECISION-REGISTER]], [[TASK-SYS-001]], [[KNOWN-ISSUES]], [[SYS001-D019-AMENDMENT-PROPOSAL-V2]], [[SYS001-FOUNDER-DECISION-MATRIX]].
