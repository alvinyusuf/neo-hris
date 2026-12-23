---
id: KNOW-SYS-001-DECISION-MATRIX-V2
type: decision-matrix
status: proposed
owner: orchestrator
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, founder-decisions, security]
---

# SYS-001 Founder Decision Matrix v2

> Preparation only. Nothing here is registered or approved unless it is explicitly
> listed as already approved. D-038 is NOT registered. SYS1-FD-11 is NOT APPROVED.
> TASK-SYS-001 remains BLOCKED. Related: [[SYS001-SECURITY-GAP-CLOSURE]].

## 1. Already approved (founder evidence only)
- Option B (distinct per-tenant authentication credentials) as the architectural **direction**.
- Strict account-wide lockout remains mandatory.
- Multi-tenant employment remains supported.
- C5 and SYS1-FD-19/20/21 are NOT approved.
- D-019 is unchanged.
- D-038 is NOT registered; SYS1-FD-11 is NOT approved; implementation is NOT authorized.
- TASK-SYS-001 remains BLOCKED.

## 2. Recommended technical defaults (NOT approved)
| ID | Recommendation | Rationale | Consequence |
|---|---|---|---|
| RD-01 | Immutable authentication identifier (canonical company code) separate from display name and URL slug | Prevents split lockout budgets and alias bypass | Requires founder policy |
| RD-02 | HMAC key versioning: rows store `key_version`; all active versions retained through rotation | Rotation must not create a fresh brute-force budget | Secret-manager dependency |
| RD-03 | Atomic account counter: one increment per attempt, threshold on returned value, atomic block, reset only on verified success for the same identity | Prevents lost updates/races | `auth_attempts` schema |
| RD-04 | Timing-equivalence protocol: one Argon2 verify, N=2000, interleaved, bootstrap CI, ±3 ms proposed margin | Makes R2 measurable | Threshold is a project default |
| RD-05 | Three-layer abuse control: coarse IP request cap, failed-attempt IP cap, account-wide lockout | Keeps IP supplemental | NAT trade-off |
| RD-06 | Trusted-proxy boundary: `TRUST_PROXY=false` default, explicit CIDRs, right-to-left traversal | Prevents XFF spoofing | Deployment config |
| RD-07 | IPv6 `/64` aggregation for IP buckets | Prevents trivial rotation | Shared-prefix collateral |
| RD-08 | One `normalizeEmail` used on every write and lookup; functional unique index decision separate | Consistent identity | Schema decision pending |
| RD-09 | Tenant-scoped session cleanup with external scheduler | Preserves tenant context | Retention values pending |

## 3. Explicit founder decisions required
| ID | Decision | Recommended default | Alternatives | Security/architecture consequence | Dependencies | Blocks implementation? |
|---|---|---|---|---|---|---|
| FF-01 | D-019 amendment and mandatory company code | Approve | Keep D-019 (conflict persists) | Resolves ambiguity | Code lifecycle | Yes |
| FF-02 | Company-code immutability and alias policy | Immutable; no aliases | Alias map | Split budgets/bypass if unmapped | RD-01 | Yes |
| FF-03 | Email normalization and DB strategy (`text` + index vs `citext`) | Normalize; decide index separately | citext migration | Case-insensitive uniqueness | Schema | Yes |
| FF-04 | Lockout threshold interpretation (10 failures vs 10th attempt) | 10th counted attempt | Credential failures only (lock unreachable) | Lockout reachability | Migration/logic | Yes |
| FF-05 | Session retention numbers | Absolute + 30 days | Other | Investigation vs storage | SYS1-FD-04/05 | No (cleanup) |
| FF-06 | Accept within-tenant account lockout DoS | Accept with notification/admin unlock | CAPTCHA (new scope) | Residual | Product | Yes |
| FF-07 | `tenants.status` ownership/behavior | SYS-001 | SYS-002/tenant admin | Schema scope | SYS1-FD-14 | Yes |
| FF-08 | `auth_attempts` ownership/registry scope | SYS-001 global security table | Separate task | Pre-auth exemption | SYS1-FD-18 | Yes |
| FF-09 | Dependency approval (`@node-rs/argon2`, `@nestjs/jwt`, dev test libs) | Approve at implementation | Alternatives | Supply chain | SYS1-FD-10 | Yes |
| FF-10 | Coarse IP request cap and `/64` aggregation | Approve proposed defaults | Exact address only | NAT collateral/evasion | RD-05/RD-07 | Yes |
| FF-11 | Timing-equivalence margin | Accept ±3 ms proposed | Tighter/looser | R2 evidence | RD-04 | No (evidence) |
| FF-12 | Implementation authorization | **NOT APPROVED** | — | Gates all work | D-038? | Yes |

## 4. Deferred to implementation planning
- Exact secret-management provider and deployment rotation runbook.
- Concrete database transaction/SQL implementation.
- Concrete rate-limit values beyond AUTH-P-11 and the proposed coarse cap.
- Monitoring thresholds and alert routing.
- Test harness/library selection and CI wiring.
- Operational retention values and scheduling details.
- CAPTCHA/proof-of-work evaluation for lockout DoS.

## 5. Consequences and dependencies
No authentication contract can be implemented while FF-01…FF-10 remain unresolved. R1/R2/R3 remain conditionally argued, not validated. KI-013 is a separate session-schema dependency owned via TASK-SYS-001. No founder decision is changed by this matrix.

## Related documents
[[SYS001-SECURITY-GAP-CLOSURE]], [[SYS001-FOUNDER-DECISION-MATRIX]],
[[SYS001-D019-AMENDMENT-PROPOSAL-V2]], [[DECISION-REGISTER]], [[TASK-SYS-001]].
