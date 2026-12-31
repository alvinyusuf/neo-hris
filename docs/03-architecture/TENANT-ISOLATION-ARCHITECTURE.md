---
id: ARCH-TENANT-001
type: system-design
status: proposed
owner: SA
created: 2026-12-17
updated: 2026-12-30
tags: [hris, architecture, multi-tenancy, security, prisma]
---

# Tenant Isolation Architecture

> **Decision status:** The core strategy is **approved** by the founder as D-009 ([[DECISION-REGISTER]]): shared schema with `tenant_id`, enforced through a Prisma extension, tenant identity from the authenticated principal only, cross-tenant relations rejected, raw SQL must respect isolation, and negative integration tests are mandatory. PostgreSQL row-level security is a deferred hardening option. Implementation details marked *(open)* are not decided.

## 1. Context and scope

Neora is multi-tenant: one hosted deployment serves multiple companies, while a self-hosted deployment may serve only one. Every company-owned record must belong to exactly one tenant, and no request may read or write another tenant's data.

This document defines:

- where tenant identity comes from;
- how request context carries it;
- how Prisma queries are constrained;
- how the database itself rejects cross-tenant relationships;
- the raw-SQL policy;
- parity for single-tenant self-hosted deployments;
- the defense-in-depth path to PostgreSQL RLS;
- the mandatory negative test strategy.

Out of scope: authentication mechanics ([[AUTHENTICATION-ARCHITECTURE]]), role/permission rules ([[PERMISSION-MATRIX]]), business rules ([[SRS-ATTENDANCE]], [[SRS-LEAVE]]).

## 2. Requirements and constraints

### 2.1 Approved requirements (D-009)

| Requirement | Meaning |
|---|---|
| Shared schema + `tenant_id` | One set of tables; rows carry the owning tenant. |
| Prisma extension enforcement | Application-level query rewriting, not ad-hoc per-query filters. |
| Principal-only tenant | Clients cannot set tenant context. |
| Isolation on all tenant-scoped queries | Reads, writes, aggregates, nested operations. |
| Cross-tenant relations rejected | Database constraints, not only application checks. |
| Raw SQL respects isolation | No unguarded raw query may escape the tenant boundary. |
| Mandatory negative integration tests | Two-tenant fixtures prove denial. |
| RLS may be added later | Defense in depth, not an MVP requirement. |

### 2.2 Constraints

- PostgreSQL + Prisma, modular monolith ([[SYSTEM-ARCHITECTURE]]).
- No microservices, no separate database per tenant in the MVP (D-009 chose shared schema).
- Self-hosted single-tenant deployments must use the same schema and enforcement; no "single tenant" bypass mode.
- Tenant context must be available to services without being threaded manually through every function signature (hence `AsyncLocalStorage`).

### 2.3 Open items

| ID | Open item | Impact |
|---|---|---|
| TEN-OQ-01 | Exact Prisma extension API version and behavior for each operation (including `findUnique` handling). | Backend implementation. |
| TEN-OQ-02 | Whether uniqueness is global or per tenant for each natural key (email, employee number, idempotency key). | Schema constraints. |
| TEN-OQ-04 | Which tables are exempt from the tenant extension (`tenants` lookup, global reference data). | Extension registry. |
| TEN-OQ-06 | Timing and scope of PostgreSQL RLS adoption. | Deferred hardening. |

**Resolved:**
- TEN-OQ-03: a client-supplied tenant field is rejected with `400 TENANT_CONTEXT_FORBIDDEN`; a cross-tenant resource identifier returns `404`. See §6.
- TEN-OQ-05: raw SQL must be parameterized, tenant-predicated, allowlisted and reviewed; `$queryRawUnsafe` is banned (TEN-P-03, [[ADR-004-sys-security-parameters]]).
- TEN-OQ-07: background jobs receive an explicit tenant context from trusted input; there is no implicit global context (TEN-P-01).

## 3. Component/module boundaries

| Component | Responsibility | Location |
|---|---|---|
| `RequestContext` (`AsyncLocalStorage`) | Holds the principal and tenant for the lifetime of a request/job. | NestJS common infrastructure |
| `PrincipalResolver` / `AuthGuard` | Produces the authenticated principal ([[AUTHENTICATION-ARCHITECTURE]]). | SYS |
| `TenantContextService` | Reads the current tenant or throws; no silent fallback. | Common |
| `TenantScopedModelRegistry` | Explicit list of tenant-scoped models and their tenant field; default-deny for unknown models. | Persistence |
| `PrismaService` with tenant extension | Rewrites queries using the current context. | Persistence |
| Repositories | The only code allowed to call Prisma; services never build raw tenant filters. | Per module |
| Database constraints/migrations | `tenant_id` columns, composite uniques, composite foreign keys. | `be` / migrations |
| Raw SQL helper *(if needed)* | Requires an explicit tenant argument; `$queryRawUnsafe` banned. | Persistence |
| Two-tenant test fixtures | Tenant A/B data and helpers. | `qa` / `be` tests |

Rule: every module uses the single shared extended Prisma client. Creating a second unextended `PrismaClient` is a defect.

## 4. Runtime flow

```mermaid
flowchart TD
    R[HTTP request] --> G[AuthGuard: verify token, load session/user]
    G --> P[Principal: userId, tenantId, role, permissions]
    P --> C[AsyncLocalStorage request context]
    C --> S[Service / domain logic]
    S --> Repo[Repository]
    Repo --> E[Prisma tenant extension]
    E -->|inject tenantId filter / validate writes| DB[(PostgreSQL + composite FKs)]
    DB --> E --> Repo --> S --> Resp[Response]
```

### 4.1 Request context

```ts
interface TenantContext {
  requestId: string;
  userId: string;
  tenantId: string;   // authoritative
  sessionId: string;
  role: string;
  permissions: string[];
}
```

- Set by the auth guard after principal resolution.
- Cleared automatically when the request scope ends (`AsyncLocalStorage` scope); no tenant leaks into the next request on a reused worker.
- A missing context is an error, never "all tenants".
- Background jobs create an explicit context from a trusted job payload; they never inherit a request context (TEN-P-01).
- Before authentication, only the SYS auth repository may touch tenant-owned auth tables, using a unique credential value (see §4.3).

### 4.2 Prisma extension rules (design)

The extension is a `$allOperations` hook over the extended client:

1. Determine the model. If it is not in the tenant-scoped registry and not explicitly exempt, **fail closed**.
2. Require a tenant context; otherwise throw `TenantContextMissingError`.
3. For reads (`findMany`, `findFirst`, `findUnique`, `count`, `aggregate`, `groupBy`): merge `tenantId` into `where`. For `findUnique`, rewrite to an equivalent filtered operation (e.g., `findFirst` with `{ id, tenantId }`) because a unique-only `where` cannot express the tenant predicate. *(TEN-OQ-01)*
4. For `create`/`createMany`: inject `tenantId`; reject input that specifies a different value.
5. For `update`/`updateMany`/`delete`/`deleteMany`/`upsert`: merge the tenant predicate into `where`; reject any write that attempts to change `tenant_id`; for `upsert`, enforce tenant in both `where` and `create`.
6. Nested writes: validate every nested `create`/`connect`/`update` target. `connect` to an existing related record bypasses simple `where` injection, so composite FKs and service-level ownership checks must cover it; the extension alone is not sufficient.
7. Do not let an operator-provided `where` override or negate the tenant predicate (no `OR` escape that widens scope). Merge with `AND`.

Illustrative shape only (not application code):

```ts
prisma.$extends({
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const ctx = tenantContext.get();           // throws if absent
        assertTenantScoped(model, ctx.tenantId);   // default-deny registry
        args.where = andTenant(args.where, ctx.tenantId);
        if (isCreate(operation)) args.data = withTenant(args.data, ctx.tenantId);
        return query(args);
      },
    },
  },
});
```

## 5. Data flow

### 5.1 Tenant column

- Every company-owned table has `tenant_id uuid NOT NULL` with an FK to `tenants(id)`.
- Indexes for tenant queries lead with `tenant_id` (e.g., `(tenant_id, employee_id, occurred_at)`).
- Natural unique keys include `tenant_id` when uniqueness is per tenant (TEN-OQ-02).

### 5.2 Composite keys and foreign keys

To make cross-tenant references impossible at the database level, parent tables expose a composite unique key and children reference it:

```sql
-- parent
CREATE TABLE employees (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  ...
  UNIQUE (tenant_id, id)
);

-- child
CREATE TABLE attendance_events (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  employee_id uuid NOT NULL,
  ...
  FOREIGN KEY (tenant_id, employee_id) REFERENCES employees (tenant_id, id)
);
```

In Prisma terms: `@@unique([tenantId, id])` on the parent and a relation with `fields: [tenantId, employeeId], references: [tenantId, id]`. A child row therefore cannot point to a parent in another tenant, even if application code is wrong.

Every relationship between tenant-owned tables should use this pattern. Relationships to the `tenants` table use `tenant_id → tenants(id)`.

### 4.3 Pre-authentication and system operations

Some operations run before a tenant can be known: resolving a user during login, looking up a refresh token by hash, creating a session, and rotating a token. They must not become a hole in the isolation model.

Rules:

- Auth persistence is accessed only by the SYS auth module, through a dedicated repository.
- Lookups use a unique credential value (login email, refresh token hash), never an arbitrary list/scan.
- Login resolves the tenant server-side from `email` plus an optional `company_code` (D-019). When the email matches several tenants and no company code is supplied, the response is the generic `AUTH_INVALID_CREDENTIALS`; tenant existence or membership is never disclosed.
- The tenant is read from the found row and then validated against the user/session; it is never supplied by the client.
- If auth tables are exempted from the tenant extension (TEN-OQ-04), that exemption is explicit in the registry, covered by tests, and limited to these tables.
- Background jobs and admin scripts likewise receive an explicit tenant context from trusted input (TEN-OQ-07), not an implicit global context.
- No general-purpose "system context" that can query any table may be exposed to controllers or services outside auth.

## 6. API interactions

- Tenant is never an API input. DTOs must not expose `tenantId` for write or filter.
- If a client sends `tenant_id` in body/query/header: reject it with `400 TENANT_CONTEXT_FORBIDDEN`. It is never silently ignored or trusted (TEN-OQ-03 resolved; matches [[PERMISSION-MATRIX]] NT-09 "rejected" and [[DATABASE-DESIGN]] §8).
- A resource identifier that exists only in another tenant returns `404`, never `403` and never data (TEN-OQ-03 resolved).
- Pagination, aggregates (dashboard), and exports are tenant-scoped automatically by the extension.
- Error codes are finalized in [[API-CONTRACT]].

## 7. Failure handling

| Failure | Required behavior |
|---|---|
| Missing tenant context | Throw; request fails closed (500/403), never unscoped query. |
| Unknown/unregistered model | Fail closed unless explicitly exempt. |
| Cross-tenant id in read | `404`, never data. |
| Cross-tenant id in update/delete | Zero rows affected → `404`. |
| Client-supplied tenant field | `400 TENANT_CONTEXT_FORBIDDEN`; the principal tenant is still the only authority. |
| Create/update with foreign `tenant_id` | Rejected by the extension and/or FK. |
| Nested `connect` to foreign record | Rejected by composite FK / service check. |
| Raw SQL without tenant predicate | Banned by policy; caught in review and tests. |
| Second Prisma client without the extension | Lint/architecture test must catch it. |
| Background job without context | Job fails; it must not run unscoped. |
| Caching *(future Redis)* | Cache keys must include `tenantId`; not in MVP. |
| Migration/seed scripts | Run with an explicit, audited tenant context; never in the request path. |

## 8. Security and tenant isolation

### 8.1 Defense layers

1. **Principal-only tenant** — no client input.
2. **Application extension** — every query scoped by default.
3. **Database composite FKs** — cross-tenant links impossible.
4. **Service object scoping** — ownership/role rules ([[PERMISSION-MATRIX]]).
5. **Negative tests** — prove each layer.
6. **RLS (future)** — catches raw SQL and application bugs.

No single layer is trusted alone.

### 8.2 Raw SQL policy

- Prefer the Prisma query API. `$queryRawUnsafe` and string-concatenated SQL are **banned** (TEN-P-03, [[ADR-004-sys-security-parameters]]).
- If raw SQL is unavoidable (complex reporting, locks), it must:
  - be parameterized;
  - include an explicit `tenant_id = $tenant` predicate on every tenant table;
  - live in a reviewed repository function with a comment and a linked test;
  - never accept tenant as a free string from a caller;
  - be listed in a small reviewed allowlist with an owner (TEN-OQ-05).
- The extension cannot reliably rewrite arbitrary raw SQL, so this is a code-review and test control, not a runtime guarantee until RLS exists.

### 8.3 Self-hosted single-tenant parity

A self-hosted deployment still seeds one tenant and uses the same `tenant_id` columns and the same extension. There is **no** `SINGLE_TENANT=true` bypass flag. This keeps hosted and self-hosted behavior identical and avoids a second, weaker code path. Operational simplicity is accepted as a minor cost.

### 8.4 Defense-in-depth path to PostgreSQL RLS

Deferred per D-009 and the decision register; not MVP. The intended path:

1. Keep the Prisma extension as the first layer.
2. Per transaction/request, set the tenant on the connection: `SET LOCAL app.current_tenant_id = '<uuid>'`.
3. Enable RLS on every tenant table with a policy equivalent to:
   `USING (tenant_id = current_setting('app.current_tenant_id')::uuid)`
   and a matching `WITH CHECK` for writes.
4. Use a non-owner application role without `BYPASSRLS`; migrations run as a separate owner role.
5. Keep the same two-tenant negative tests; add raw-SQL bypass tests that now fail at the database.

Connection pooling and `SET LOCAL` scope must be verified before adoption.

### 8.5 Negative test strategy (two tenants)

Fixtures: Tenant A and Tenant B, each with a user, employee, manager, attendance event, leave request, and leave balance. Every test asserts both "no data returned" and "no mutation occurred".

Every endpoint that reads, updates, deletes, or approves tenant data requires at least one two-tenant negative case (TEN-P-05): a cross-tenant identifier returns `404`, and a client-supplied tenant field returns `400 TENANT_CONTEXT_FORBIDDEN`.

| ID | Scenario | Expected |
|---|---|---|
| NT-TEN-01 | A user reads B employee by id | 404 / not found |
| NT-TEN-02 | A user updates/deletes B leave request | 404 / zero rows |
| NT-TEN-03 | A employee creates attendance for B employee id | Rejected |
| NT-TEN-04 | A manager approves B subordinate's leave | 404 / denied |
| NT-TEN-05 | A HR admin lists attendance/leave | Only A rows |
| NT-TEN-06 | Create child row with B parent under A context | FK/extension rejection |
| NT-TEN-07 | Nested `connect` to B record | Rejected |
| NT-TEN-08 | Client sends `tenant_id = B` in body/header | `400 TENANT_CONTEXT_FORBIDDEN`; operation never runs in A or B |
| NT-TEN-09 | Access token `tid = A` but session/user tenant B | Rejected and session revoked |
| NT-TEN-10 | Aggregate/count/groupBy/dashboard | Only A totals |
| NT-TEN-11 | Upsert targeting B id | Cannot update B; no B row created |
| NT-TEN-12 | Raw SQL attempt to read B | Blocked by policy/test (RLS later) |
| NT-TEN-13 | Background job for A reads B | Impossible: no unscoped context |
| NT-TEN-14 | Same natural key in A and B (e.g., email) | Matches TEN-OQ-02 decision |

These extend the business negative tests NT-01…NT-12 in [[PERMISSION-MATRIX]]; both sets are mandatory.

## 9. Observability

- Log `requestId`, `tenantId`, `userId`, operation outcome (no personal data, no raw SQL with values).
- Emit a counter for tenant-scope violations (`tenant_scope_violation_total`) and extension fail-closed errors.
- Audit cross-tenant denials and any raw-SQL repository invocation *(open)*.
- Never log B-tenant identifiers in A-tenant request logs beyond the attempted id (which is not personal data by itself) *(policy open)*.

## 10. Alternatives and trade-offs

| Option | Description | Pros | Cons | Verdict |
|---|---|---|---|---|
| A. Ad-hoc per-query filters | Developers add `tenantId` manually. | No infrastructure. | One omission leaks data; unenforceable. | Rejected. |
| B. Schema per tenant | One PostgreSQL schema per company. | Strong separation; easy per-tenant backup. | Migration fan-out, connection/search_path complexity, Prisma multi-schema pain. | Not chosen for MVP. |
| C. Database per tenant | Full physical isolation. | Strongest isolation. | Operationally heavy; contradicts shared hosted demo. | Not chosen for MVP. |
| D. Shared schema + `tenant_id` + Prisma extension + composite FKs (+ future RLS) | Approved D-009. | Simple operations, one migration stream, enforceable in layers. | Requires discipline; raw SQL is a gap until RLS. | **Approved (D-009)**. |

## 11. Rollout/migration

- Greenfield: every new table must include `tenant_id`, a tenant FK, and composite keys where it is a relation target.
- Migration review checklist: tenant column present; index leads with tenant; composite FK for each tenant-owned relation; no cross-tenant-capable unique key.
- Add the extension and registry before the first module repository is written; adding it later risks unscoped queries.
- RLS is a later migration (TEN-OQ-06) and must not change application behavior.
- Seed/reset scripts for the demo create Tenant A (and Tenant B only for tests) with synthetic data (D-012; no real employee data).

## 12. Related documents

- [[SECURITY-DESIGN]]
- [[AUTHENTICATION-ARCHITECTURE]]
- [[ADR-002-tenant-isolation]]
- [[ADR-001-authentication-and-session]]
- [[PERMISSION-MATRIX]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[SYSTEM-ARCHITECTURE]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[DECISION-REGISTER]]
- [[HRIS-MVP-demo]]
- [[TEST-STRATEGY]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-17 | Initial tenant isolation architecture from D-009; extension, composite FK, raw SQL policy, self-hosted parity, RLS path, two-tenant negative tests. | SA |
| 2026-12-17 | Resolved TEN-OQ-03: client-supplied tenant field is rejected with `400 TENANT_CONTEXT_FORBIDDEN`; cross-tenant resources return `404`. Documented D-019 login tenant resolution in the pre-authentication section. | SA |
| 2026-12-18 | Applied [[ADR-004-sys-security-parameters]] TEN-P-01..05: context lifecycle and clearing, explicit background-job context, pre-auth auth-repository-only access, tenant-write validation, raw-SQL allowlist with `$queryRawUnsafe` banned, and a two-tenant negative fixture per endpoint. Resolved TEN-OQ-05 and TEN-OQ-07; aligned NT-TEN-08 to `400`. | SA |
| 2026-12-30 | Updated product display name under D-059. | orchestrator |
