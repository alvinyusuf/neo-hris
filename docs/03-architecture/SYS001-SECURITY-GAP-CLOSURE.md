---
id: ARCH-SYS-001-SEC-CLOSURE
type: system-design
status: proposed
owner: SA
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, security, lockout, timing, ip-throttling]
---

# SYS-001 Security Gap Closure (H-1, H-2, H-3)

> Contract proposal only. No founder decision is approved here. D-019 and D-009 are unchanged.
> D-038 is not registered. SYS1-FD-11 is NOT APPROVED. TASK-SYS-001 remains BLOCKED.
> No implementation authorization is granted.

Sources: [[SYS001-OPTION-B-CONTRACT-CLOSURE]], [[SYS001-D019-AMENDMENT-PROPOSAL-V2]],
[[SYS001-FOUNDER-DECISION-MATRIX]], [[SYS001-OPTION-B-INDEPENDENT-REVIEW]],
[[DECISION-REGISTER]], [[AUTHENTICATION-ARCHITECTURE]], [[DATABASE-DESIGN]],
[[API-CONTRACT]], [[ADR-004-sys-security-parameters]], [[TASK-SYS-001]], [[KNOWN-ISSUES]].
Repository baseline `feat/sys-foundation`, HEAD `5b40a8d`.

## 1. H-1 Lockout identity and HMAC security contract

### 1.1 Identity stability (recommended, NOT approved)
- The authentication identifier is the **canonical company code**, immutable for the life of the tenant. Display name and URL slug may change independently.
- Renames: not permitted for authentication; if the product requires a rename, every historical identifier must resolve to one canonical string **before** lockout keying.
- Aliases/historical identifiers: never accepted as separate authentication identities. If accepted at all, they are canonicalized first so all representations share one budget.
- Tenant deletion: tenants are never hard-deleted (DATABASE §7); a retired code is tombstoned and never reused.
- Suspension: the code still resolves; login returns 403 after password verification; the lockout bucket is unchanged.
- Canonical mapping ownership: tenant administration (not implemented in Slice 1); SYS-002 consumes the tenant identity.
- Founder decision required: immutability and alias policy.

### 1.2 HMAC secret management contract
| Concern | Requirement |
|---|---|
| Generation | CSPRNG, at least 256 bits, distinct per purpose/environment |
| Storage | Secret manager or environment only; never in the repository or logs |
| Access | Only the SYS auth process; least privilege |
| Separation | Development, test, staging, production use different secrets |
| Versioning | Every `auth_attempts` row records `key_version`; all active versions are available to the verifier |
| Rotation | New rows use the new version; lookup tries active versions so existing budgets remain valid; retire an old version only after the longest window/block |
| Rolling deployment | All instances hold the same active versions; version is stored with the row |
| Backup/recovery | Secret manager backup; losing a version invalidates those budgets (documented failure) |
| Compromise | Revoke all sessions, rotate, retire compromised versions, audit; counters under it may reset |
| Audit | Rotation events and the key version used per decision |

A rotation that changed the effective key without version retention would silently create a fresh brute-force budget. Version retention is the required control.

### 1.3 Atomic counter contract (behavioral)
- Each login attempt increments exactly one account row and one IP row at most once.
- The threshold is evaluated on the value returned by the atomic update, not on a stale read.
- Setting `blocked_until` and reading it are atomic with the increment.
- Concurrent failures cannot lose updates; concurrent success and failure serialize on the same identity row.
- Reset affects only the same identity and only after a verified password.
- Expiry is by timestamp, not by counter reset; a stale count row must not re-lock after expiry.
- Across instances the shared database is the authority.
- If the counter store is unavailable, authentication fails closed (503); it never bypasses lockout.
Illustrative atomic shape (not executed):
`INSERT ... ON CONFLICT (scope,key_hash,window_start) DO UPDATE SET attempt_count = auth_attempts.attempt_count + 1 RETURNING attempt_count, blocked_until;`

### 1.4 H-1 conclusion
| Category | Statement |
|---|---|
| Contractual guarantee | One bucket per canonical authentication identity, provided the identity is immutable/alias-mapped and normalization is shared |
| Necessary assumptions | Company-code immutability or alias mapping; one `normalizeEmail`; key-version retention; atomic store |
| Unresolved founder decisions | Company-code immutability/alias policy; acceptance of HMAC-key operational model |
| Implementation dependencies | Migration C (`auth_attempts`), secret manager, atomic SQL |
| Tests | T-H1-1 case/whitespace/alias variants share one budget; T-H1-2 rotation preserves the budget; T-H1-3 concurrent increments; T-H1-4 store outage fails closed |
No claim of validation.

## 2. H-2 R2 timing and enumeration protocol

### 2.1 Response consistency
| Case | Status/code | Body |
|---|---|---|
| Known tenant + known email + wrong password | 401 AUTH_INVALID_CREDENTIALS | Same generic envelope |
| Known tenant + unknown email | 401 AUTH_INVALID_CREDENTIALS | Same |
| Unknown tenant + known email | 401 AUTH_INVALID_CREDENTIALS | Same |
| Unknown tenant + unknown email | 401 AUTH_INVALID_CREDENTIALS | Same |
| Suspended tenant + correct password | 403 AUTH_ACCOUNT_DISABLED | No tenant hint |
| Deactivated/locked account | 403 / 429 | No account hint |
| Invalid company-code format | 422 VALIDATION_FAILED (format only) | No existence hint |
| Alias/historical code | Same as canonical tenant | Same |
Recovery responses are generic and independent of existence.

### 2.2 Password-hashing behavior
- Exactly one Argon2id verification per login request before any status disclosure: real for a single match, dummy for zero or multiple matches and for an unknown tenant.
- The dummy hash is derived with the **same** parameters (m, t, p, salt length, hash length) as production hashes and is re-derived after any upward tuning.
- Query shape is constant (tenant lookup by code, one user lookup `take: 2`).
- Assumption: Argon2 dominates request time; DB differences are small.

### 2.3 Timing protocol (PROPOSED thresholds, not a validated standard)
- Environment: isolated host, fixed CPU governor, no concurrent load, production-like Node and PostgreSQL, warm connections.
- Controlled variables: same endpoint, headers, password length, tenant/user fixtures, indexes.
- Sample size: N = 2000 per path (rationale: detect a 3 ms median shift at ~10 ms SD with power > 0.8 using a non-parametric test).
- Ordering: randomized interleaving of paths; warm-up 100 requests discarded.
- Metrics: median, p95, p99; bootstrap 95% CI of the median difference.
- Statistical method: two-sided Mann-Whitney for difference plus bootstrap CI of median difference.
- Acceptance: the 95% CI of the median difference lies entirely within ±3 ms, and the p95 difference is within ±10 ms. **The ±3 ms margin is a proposed project default, not a security standard.**
- Limitations: cannot prove absence of a side channel; only bounds it. False positives from jitter and false negatives from low power are possible.

### 2.4 Adversarial tests (specified, not executed)
T-H2-1 repeated known/unknown probing; T-H2-2 cross-bucket probing with aliases; T-H2-3 timing during lockout; T-H2-4 recovery enumeration; T-H2-5 concurrent requests; T-H2-6 distributed probing.
Evidence class: test specification prepared; no execution evidence.

## 3. H-3 IP throttling contract

### 3.1 Account-lockout invariants
- Account lockout is keyed to the tenant-specific authentication identity only.
- IP throttling cannot replace, create, reset, or split account lockout counters.
- IP 429 responses never set account `blocked_until`.
- A shared IP never merges account identities.

### 3.2 Network throttling behavior (recommended)
Three independent layers:
1. **Coarse request protection** (pre-verification): a high per-IP request cap (for example 100/15 min) to bound CPU. A valid credential may be temporarily blocked under attack; documented trade-off.
2. **Failed-authentication abuse detection** (post-verification): the AUTH-P-11 20/15 min IP failed-attempt cap; valid credentials are not blocked by this layer.
3. **Account-wide lockout** (mandatory): per identity, never origin-scoped.
- Counting: failed attempts only for layer 2; layer 1 counts requests.
- IPv4: exact. IPv6: `/64` aggregation recommended (founder decision); otherwise rotation residual documented.
- Distributed attacks: account lockout plus monitoring; the IP layer is supplemental.
- Proxy: `TRUST_PROXY=false` default; explicit trusted CIDRs; right-to-left; ignore untrusted; canonicalize; never trust arbitrary XFF.
- Expiry/recovery: fixed window; 429 with `Retry-After`; normal after the window.
- Monitoring/audit: counts, alerting, no raw IP.

### 3.3 Trade-offs
A pre-verification IP cap can block legitimate NAT users during an attack; a post-verification-only cap cannot. The recommended split bounds CPU while keeping valid logins available through layer 2. All numeric values (100 request cap, /64) are **proposed**, not approved.

### 3.4 Failure behavior
If the throttle store is unavailable, authentication fails closed (503) rather than bypassing account lockout. Availability trade-off is explicit; authentication security guarantees are not weakened.

## 4. Cross-requirement security review
| Requirement | Objective | Contract | Assumptions | Attacks | Residual | Test | Evidence |
|---|---|---|---|---|---|---|---|
| R1 account-wide lockout | One budget per tenant identity | Canonical-code HMAC bucket | Immutable/alias-mapped code; atomic store | distributed, concurrent | Within-tenant DoS | T-H1-1…4 | Test spec; not validated |
| R2 no oracle | Uniform behavior | Same responses, one Argon2, timing protocol | Argon2 dominates; aliases mapped | cross-bucket, timing, recovery | Timing not fully provable | T-H2-1…6 | Test spec; not validated |
| R3 no cross-tenant DoS | Tenant in key | Code-specific bucket | Canonicalization shared | alias split, code guessing | IP-coarse cap NAT collateral | T-H3-1…4 | Test spec; not validated |
| Tenant isolation | Principal-only tenant | AuthRepository pre-auth; session tenant | Registry exemption | context confusion | None identified | cross-tenant tests | Contract only |
| IP throttling | Supplemental | Three layers | Trusted proxy config | spoofing, NAT | Legitimate blocking under attack | T-H3-1…4 | Test spec |
| Company-code lifecycle | Stable identity | Immutable or alias-mapped | Founder policy | rename split | Policy pending | T-H1-1 | Unresolved decision |

Conflicts: account-wide lockout vs cross-tenant DoS (resolved only by tenant-specific identity under Option B); enumeration vs lockout observability (needs uniform buckets); IP throttling vs NAT availability (trade-off); company-code mutability vs budget stability (founder decision). R1/R2/R3 remain **conditional**, not independently validated.

## 5. Disposition of the independent review Highs
| Review High | Disposition |
|---|---|
| H-1 lockout equivalence, HMAC secret/rotation, atomic counters | **Partially addressed contractually; requires founder approval (immutability/aliases) and implementation evidence (key versions, atomic SQL)** |
| H-2 R2 timing/enumeration protocol | **Addressed as a test specification; requires implementation evidence; thresholds are proposed** |
| H-3 IP throttling/trusted proxy | **Addressed contractually; `/64` and numeric caps require founder decision; implementation evidence needed** |

## 6. Remaining security assumptions
1. Canonical code is immutable or fully alias-mapped.
2. One normalization function is used everywhere.
3. HMAC key versions are retained through rotation.
4. Counter updates are atomic and the store is authoritative.
5. Trusted-proxy CIDRs are configured correctly.
6. Dummy Argon2 equals real parameters and query shapes are equal.
7. Responses and `Retry-After` are uniform.
8. Sessions are tenant-bound and refresh validates the row tenant.
9. Status is checked on refresh and protected requests.

## 7. Unresolved decisions and dependencies
Founder decisions: company-code immutability/alias policy; `/64` aggregation; coarse IP cap value; timing margin; lockout threshold interpretation; within-tenant DoS acceptance; retention; tenant-status/auth-attempts ownership; dependencies; implementation authorization.
Implementation dependencies: KI-013 migration, `auth_attempts` schema, secret manager, test harness, SYS-002 context.

## 8. Authorization status
No source contract, decision record, Prisma schema, migration, database, dependency, or configuration was modified. TASK-SYS-001 remains BLOCKED. D-038 is not registered. SYS1-FD-11 is NOT APPROVED.

## Related documents
[[SYS001-OPTION-B-CONTRACT-CLOSURE]], [[SYS001-D019-AMENDMENT-PROPOSAL-V2]],
[[SYS001-FOUNDER-DECISION-MATRIX]], [[SYS001-FOUNDER-DECISION-MATRIX-V2]],
[[SYS001-OPTION-B-INDEPENDENT-REVIEW]], [[DECISION-REGISTER]], [[TASK-SYS-001]].
