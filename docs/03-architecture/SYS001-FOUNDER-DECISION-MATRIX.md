---
id: KNOW-SYS-001-DECISION-MATRIX
type: decision-matrix
status: proposed
owner: orchestrator
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, identity, founder-decisions]
---

# SYS-001 Founder Decision Matrix

> Preparation only. No decision here is registered or approved unless it appears
> under "Already approved." D-038 is not registered. SYS1-FD-11 is NOT APPROVED.
> TASK-SYS-001 remains BLOCKED.

## 1. Already approved (founder)
- Option B as the architectural direction: distinct per-tenant authentication credentials.
- Strict account-wide lockout remains mandatory.
- Multi-tenant employment must remain supported.
- C5 and SYS1-FD-19/20/21 are NOT approved.
- D-019 is unchanged.
- D-038 is NOT registered; SYS1-FD-11 is NOT approved; implementation is NOT authorized.
- TASK-SYS-001 remains BLOCKED.

## 2. Decisions that can be recommended directly (not approved)
| ID | Recommendation | Reasoning | Consequence |
|---|---|---|---|
| RM-01 | Use `company_code` as the login identifier; keep `slug` as display/URL if retained | Schema and API already use company code; D-019 already does | [[DATABASE-DESIGN]] §4.1 must be reconciled |
| RM-02 | Canonicalize company code: trim, case-insensitive, ASCII lowercase `[a-z0-9-]`, 3–63 | Prevents split lockout budgets | Alias/rename policy needed |
| RM-03 | Account lock key = HMAC of canonical code + normalized email | Uniform for known/unknown, tenant-specific | Requires alias mapping before keying |
| RM-04 | Normalize email: trim, NFC, IDNA domain, lowercase local part, no dot/plus stripping | One function for all paths | DB enforcement still weak with `text` |
| RM-05 | Company code mandatory on forgot-password | Avoids cross-tenant recovery disclosure | UX change |
| RM-06 | Employee transfer = new account in target tenant, deactivate old | Preserves sessions/history | Product process |
| RM-07 | Retain session rows until absolute + 30 days, CLI + external scheduler | Bounded investigation window, anchor preserved | Founder must confirm numbers |
| RM-08 | Do not use `users.status = LOCKED` for temporary rate limiting | AUTH-P-12 maps rate limit to 429 | Requires wording alignment |

## 3. Decisions requiring explicit founder approval
| ID | Decision | Recommended default | Alternatives | Security/architecture consequence | Dependencies | Blocks implementation? |
|---|---|---|---|---|---|---|
| FD-D019 | Amend D-019 to require company code and per-tenant identity | Approve | Keep D-019 (incompatibility persists) | Resolves R1/R2/R3 conflict | Code canonicalization | Yes |
| FD-CC | Company code mandatory for all clients | Yes | Transition period | Breaking change; no email-only fallback | API/UI | Yes |
| FD-CC2 | Company-code rename/alias policy | No aliases; immutable | Alias map | Split budgets if unmapped | FD-CC | Yes |
| FD-EMAIL | `citext` vs `text` + functional unique index | `text` + normalized writes now; decide index | `citext` migration | DB-level uniqueness | Schema | Yes |
| FD-LOCK | 10 failures vs 10 attempts | 10th attempt (counted denials) | Count only credential failures (lock unreachable) | Lockout reachability | Migration/logic | Yes |
| FD-RET | Session retention numbers | 30 days post-absolute | Other | Investigation vs storage | SYS1-FD-04/05 | No (cleanup) |
| FD-DOS | Accept within-tenant account lockout DoS | Accept with notification/admin unlock | CAPTCHA (new scope) | Residual | Product | Yes |
| FD-STATUS | `tenants.status` ownership | SYS-001 | SYS-002/tenant admin | Schema scope | SYS1-FD-14 | Yes |
| FD-ATT | `auth_attempts` ownership/registry | SYS-001, global security table | Separate task | Pre-auth exemption | SYS1-FD-18 | Yes |
| FD-DEP | Dependencies (`@node-rs/argon2`, `@nestjs/jwt`, dev test libs) | Approve at implementation | Alternatives | Supply chain | SYS1-FD-10 | Yes |
| FD-IMPL | SYS-001 implementation authorization | NOT APPROVED | — | Gates all work | D-038? | Yes |

## 4. Decisions deferred to implementation planning
- Exact Argon2id parameter tuning (benchmark; never below baseline).
- Exact batch sizes, cleanup schedule, and monitoring thresholds.
- HTTP harness, fixture factory, and per-suite isolation details.
- KMS/secret storage and key rotation operational details.
- CAPTCHA/proof-of-work consideration for lockout DoS.
- Transition duration for existing clients.

## 5. Consequences and blocking dependencies
The authentication contract cannot be implemented while FD-D019, FD-CC, FD-LOCK, FD-DOS, FD-STATUS, FD-ATT, FD-DEP, and FD-IMPL are unresolved. R1/R2/R3 are conditionally satisfiable under Option B only if the canonical-code key and uniform responses are approved. No runtime validation exists.

## Related documents
[[DECISION-REGISTER]], [[TASK-SYS-001]], [[SYS001-OPTION-B-CONTRACT-CLOSURE]], [[SYS001-D019-AMENDMENT-PROPOSAL-V2]].
