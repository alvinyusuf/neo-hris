---
id: ADR-002
type: architecture-decision
status: approved
owner: SA
created: 2026-12-17
updated: 2026-12-17
tags: [hris, architecture, adr, multi-tenancy, security]
---

# ADR-002 — Tenant isolation strategy

## Status

**Accepted.** Founder-approved as D-009 in [[DECISION-REGISTER]] (2026-12-17). Cross-tenant error semantics are resolved (client-supplied tenant field → `400 TENANT_CONTEXT_FORBIDDEN`; cross-tenant resource → `404`). Implementation details and the RLS timeline remain open (see [[TENANT-ISOLATION-ARCHITECTURE]] §2.3).

## Context

One hosted deployment serves multiple companies, and a self-hosted deployment may serve one. Employee, attendance, and leave data are sensitive and company-owned. A single missing filter would leak one company's data to another. The MVP uses PostgreSQL + Prisma in a modular monolith, with no microservices or per-tenant database operations.

## Decision drivers

- D-009: shared schema with `tenant_id`; enforce through a Prisma extension; tenant only from the authenticated principal; cross-tenant relations rejected; raw SQL must respect isolation; mandatory negative integration tests; RLS may come later.
- D-009 also implies client-supplied tenant values are untrusted.
- Self-hosted and hosted deployments should not diverge into a strong and a weak code path.
- MVP simplicity: one migration stream, one connection pool, no schema fan-out.
- Defense in depth: application filter plus database constraints.

## Options considered

### Option A — Ad-hoc per-query tenant filters
- Pros: no infrastructure.
- Cons: relies on every developer remembering the filter; one omission leaks data; untestable as a systemic property. Rejected.

### Option B — Schema per tenant
- Pros: strong separation; per-tenant backup/restore.
- Cons: migration fan-out, `search_path`/connection complexity, Prisma multi-schema friction, heavier operations for the demo. Not chosen.

### Option C — Database per tenant
- Pros: strongest physical isolation.
- Cons: heaviest operations, contradicts the shared hosted demo model, cross-tenant reporting becomes hard. Not chosen.

### Option D — Shared schema + `tenant_id` + Prisma extension + composite foreign keys, with optional later RLS (chosen)
- Pros: one schema and migration stream, enforceable in layers, testable, works for hosted and self-hosted, RLS can be added as hardening.
- Cons: requires strict discipline around raw SQL and nested writes; extension is application-level, not a database guarantee until RLS.

## Decision

Adopt **Option D**:

1. Every company-owned table has `tenant_id uuid NOT NULL` referencing `tenants(id)`, with tenant-leading indexes.
2. A request-scoped `AsyncLocalStorage` context holds the authenticated principal; the tenant comes only from the session/user, never from body, query, or header.
3. A Prisma Client Extension applies a default-deny tenant-scoped model registry, injects/validates `tenantId` on reads and writes, and fails closed when context is missing.
4. Parent tables expose `UNIQUE (tenant_id, id)`; child relations use composite FKs `(tenant_id, parent_id)` so cross-tenant links are impossible at the database level.
5. Raw SQL is discouraged; any approved raw SQL must be parameterized, explicitly tenant-predicated, reviewed, and tested. `$queryRawUnsafe` is banned.
6. Negative integration tests with two tenants are mandatory for every tenant-scoped repository and endpoint.
7. PostgreSQL RLS is a deferred hardening step, not an MVP requirement; the application extension remains even after RLS is added.
8. Self-hosted single-tenant deployments use the same schema and enforcement with one seeded tenant; no bypass flag.
9. A client-supplied tenant field is rejected with `400 TENANT_CONTEXT_FORBIDDEN`; a resource identifier that exists only in another tenant returns `404` (TEN-OQ-03).

## Consequences

### Positive
- Tenant scoping is the default rather than a per-query decision.
- Composite FKs catch cross-tenant relation bugs that application filters miss.
- One code path for hosted and self-hosted.
- A clear path to RLS without redesign.

### Negative / trade-offs
- Every query pays a small extension overhead.
- Nested writes and raw SQL still need explicit care.
- Composite keys add schema complexity.
- Extension behavior must be verified per Prisma version (TEN-OQ-01).
- Errors must not leak the existence of other tenants' rows.

## Security and operational impact

- Missing context must fail closed; no fallback to "all tenants".
- A second unextended Prisma client is a security defect and must be prevented by architecture tests.
- Raw SQL is the main residual gap until RLS.
- Logs must include tenant and request ids but no personal data.
- Cross-tenant denials should be audited/metricized.
- RLS adoption requires a non-owner application role and correct `SET LOCAL` handling under pooling.

## Migration / rollout plan

Greenfield. Apply the tenant column/composite-key convention from the first migration, install the extension and registry before the first repository, then add module repositories. RLS is a later migration (TEN-OQ-06). Demo seeds create the fictional tenant (and a second tenant only in tests) with synthetic data (D-012).

## Related documents

- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[SECURITY-DESIGN]]
- [[AUTHENTICATION-ARCHITECTURE]]
- [[ADR-001-authentication-and-session]]
- [[PERMISSION-MATRIX]]
- [[DECISION-REGISTER]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[HRIS-MVP-demo]]
- [[TEST-STRATEGY]]
