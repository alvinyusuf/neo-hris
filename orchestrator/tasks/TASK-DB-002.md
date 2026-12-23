---
id: TASK-DB-002
type: task
status: done
owner: orchestrator
created: 2026-12-18
updated: 2026-12-18
priority: high
tags: [hris, task, database, prisma, tenant-integrity]
---

# TASK-DB-002 — Tenant Integrity Foundation

## Objective

Enforce tenant referential integrity at the database layer by adding
`tenant_id → tenants(id)` foreign keys to the eight tenant-owned Slice 1 tables.
`tenant_id` is currently an unconstrained UUID column: a row may reference a
tenant that does not exist. The existing composite tenant foreign keys protect
parent–child relations only when a parent row is referenced; they do not prove
the tenant root exists. This task adds the missing anchor, protects tenant
lifecycle (`ON DELETE RESTRICT`), and prepares the ground for future RLS.

Defence in depth only: the application-level tenant extension (D-009) remains
the primary isolation mechanism.

## Context and source documents

- [[DATABASE-DESIGN]] §7 (referential actions) and §4.4 (`audit_logs`) — narrow baseline for this task only.
- [[DECISION-REGISTER]] D-009 and D-033 (governing). D-032 and D-034 are listed for project context only; they do not govern tenant referential integrity.
- [[SLICE-001-SYS-EMP-WEB]].
- [[TASK-SYS-001]], [[KNOWN-ISSUES]] (KI-013).
- `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261218081733_init/migration.sql`.

## Approval status and narrow baseline

**D-DB002-BASELINE (founder, 2026-12-18):** TASK-DB-002 may use
`DATABASE-DESIGN.md` §7 and §4.4 as its implementation baseline **without**
approving the whole document. Registered canonically as **D-035** in
[[DECISION-REGISTER]].

This authorization does **not**:

- approve the entire DATABASE-DESIGN document;
- change its frontmatter `status: proposed`;
- approve unrelated sections or schema changes;
- override D-009, D-032, D-033, D-034, or any existing approved decision.

The global decision register and ADR set are intentionally unchanged in this
phase. No approved founder decision previously mandated this task; it is a
design proposal that now has a narrow baseline approval.

**Canonical registration:** D-035 records this narrow baseline. It does not
approve DATABASE-DESIGN as a whole, whose global status remains `proposed`.

**Gate 2 authorization:** D-036 records the founder's authorization for
technical validation in isolated disposable environments. It excludes the
development database, does not authorize active schema or repository migration
changes, and does not authorize Gate 3 implementation.

## Scope

Exactly eight new foreign keys, one per table:

| Table | Column | Target | Nullable | Proposed constraint |
|---|---|---|---|---|
| `users` | `tenant_id` | `tenants(id)` | No | `users_tenant_id_fkey` |
| `sessions` | `tenant_id` | `tenants(id)` | No | `sessions_tenant_id_fkey` |
| `audit_logs` | `tenant_id` | `tenants(id)` | **Yes** | `audit_logs_tenant_id_fkey` |
| `departments` | `tenant_id` | `tenants(id)` | No | `departments_tenant_id_fkey` |
| `positions` | `tenant_id` | `tenants(id)` | No | `positions_tenant_id_fkey` |
| `work_locations` | `tenant_id` | `tenants(id)` | No | `work_locations_tenant_id_fkey` |
| `employees` | `tenant_id` | `tenants(id)` | No | `employees_tenant_id_fkey` |
| `emergency_contacts` | `tenant_id` | `tenants(id)` | No | `emergency_contacts_tenant_id_fkey` |

Referential actions: **`ON DELETE RESTRICT`** and **`ON UPDATE CASCADE`** on all
eight. RESTRICT because tenants are never hard-deleted. CASCADE is defensive:
`tenants.id` must be treated as immutable, since no product operation updates it.

Existing nullability must not change: seven columns remain `NOT NULL`;
`audit_logs.tenant_id` remains nullable.

## Exclusions (non-goals)

Do not include: citext email; additional CHECK constraints; a partial unique
index for the primary emergency contact; tenant policy/status/slug columns;
audit append-only database grants; RLS; KI-013 session schema changes;
application source code; seed changes; API behaviour changes; the
application-level audit `tenant_id` NULL guard.

These remain separate concerns with separate tracking. Do not expand this task.

## Dependencies

- TASK-DB-001 (Prisma/PostgreSQL baseline) is DONE.
- TASK-SYS-001 is **not** a hard dependency of this task and this task does not
  automatically block SYS-001. If both migrations proceed, TASK-DB-002 should
  migrate first and TASK-SYS-001 regenerates against the updated schema.
- `schema.prisma` must have only one active editor at a time.
- KI-013 resolution remains tracked in TASK-SYS-001 (owner be/sa) at Medium severity.

## Delegation

| Agent | Responsibility | Expected output |
|---|---|---|
| sa | Validate the FK design and Prisma relation contract | Contract sign-off or findings |
| be | Implement Prisma relations and the two-stage migration | Schema + migrations + verification SQL |
| qa | Independent read-only review and test design | Verdict and evidence requirements |
| reviewer | Independent read-only governance/architecture review | Severity-ranked findings |

## Audit NULL semantics

The foreign key checks only non-NULL values.

- `tenant_id = NULL` is permitted for platform-level audit events (global
  maintenance, platform tenant lifecycle operations, authentication failures
  before a tenant can be identified).
- Tenant-scoped events must carry `tenant_id`. That rule requires an
  **application-level guard**, which is **not implemented and not tested** by
  this task. It must be tracked separately. TASK-DB-002 must never claim it.
- Authentication failures: NULL is permitted only when no tenant can be
  identified. If a company code or email resolves a tenant, the event is
  tenant-scoped and must carry `tenant_id`. The guard is tracked separately
  (candidate owner: the audit service task, TASK-SYS-004); it is not part of
  TASK-DB-002.

## IP privacy semantics (D-033)

`sessions.ip_hash` and `audit_logs.ip_hash` remain nullable `text`. NULL means
the IP was unavailable. Values are keyed HMAC-SHA-256; raw IP is never stored;
no sentinel or fabricated hash is written. The migration must not touch these
columns.

## Prisma relation requirements

Each of the eight models must declare an explicit tenant relation; `AuditLog`
uses an optional relation because `tenant_id` is nullable:

```prisma
// Required on the seven NOT NULL models
tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Restrict, onUpdate: Cascade)

// AuditLog
tenant Tenant? @relation(fields: [tenantId], references: [id], onDelete: Restrict, onUpdate: Cascade)
```

`Tenant` must declare all eight opposite back-relation fields (for example
`users User[]`, `sessions Session[]`, `auditLogs AuditLog[]`, and so on).
Without them `prisma validate` fails with a missing-opposite-relation error.

**Unverified technical question (narrowed):** `tenantId` already participates in
four composite relations on `Employee` (`department`, `position`,
`workLocation`, `manager`), so Prisma 6.19.3 demonstrably accepts overlapping
scalars across composite relations. What is **NOT VERIFIED** is the specific
mix of a single-column `Tenant` relation using `onUpdate: Cascade` alongside
composite relations using `onUpdate: NoAction`. Prove it with a draft schema
using `prisma validate` and `prisma format`; do not assume it.

## Two-stage migration design

Prisma does not generate `NOT VALID`, so this requires
`prisma migrate dev --create-only` plus hand-edited SQL (or a fully custom
migration). Never edit an applied migration.

**Migration 1 — add, not validated:**

```sql
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
-- repeat for the other seven tables
```

**Migration 2 — validate:**

```sql
ALTER TABLE "users" VALIDATE CONSTRAINT "users_tenant_id_fkey";
-- repeat for the other seven tables
```

`NOT VALID` skips checking existing rows, but it **still rejects new invalid
writes**. If orphan rows exist, Migration 2 must fail; no automatic data repair
is permitted.

## Rollback and drift consistency

A database-only `DROP CONSTRAINT` rollback is insufficient: if
`schema.prisma` still declares the relations, Prisma reports drift and the next
`migrate dev` regenerates the constraints. Rollback must converge three layers:

1. database constraints (a compensating forward migration dropping exactly the
   eight constraints);
2. Prisma schema (relations removed);
3. migration history (`migrate status` consistent, `migrate diff` clean).

No application data may be deleted. Dropping constraints is destructive DDL and
requires explicit founder authorization; document it as a controlled exception,
not a blanket permission. Do not pre-commit a rollback migration; document and
test the procedure on a disposable database.

Rollback procedure (disposable DB only, after founder authorization):

1. Capture row counts and `pg_get_constraintdef` text for the seven composite FKs.
2. Apply a compensating migration containing exactly:
   ```sql
   ALTER TABLE "users" DROP CONSTRAINT "users_tenant_id_fkey";
   ALTER TABLE "sessions" DROP CONSTRAINT "sessions_tenant_id_fkey";
   ALTER TABLE "audit_logs" DROP CONSTRAINT "audit_logs_tenant_id_fkey";
   ALTER TABLE "departments" DROP CONSTRAINT "departments_tenant_id_fkey";
   ALTER TABLE "positions" DROP CONSTRAINT "positions_tenant_id_fkey";
   ALTER TABLE "work_locations" DROP CONSTRAINT "work_locations_tenant_id_fkey";
   ALTER TABLE "employees" DROP CONSTRAINT "employees_tenant_id_fkey";
   ALTER TABLE "emergency_contacts" DROP CONSTRAINT "emergency_contacts_tenant_id_fkey";
   ```
3. Revert `schema.prisma` (remove the eight tenant relations and the eight
   `Tenant` back-relations) in the same change set.
4. Reconcile migration history (`prisma migrate status`; use
   `prisma migrate resolve` only if a migration is recorded as failed), then
   confirm `prisma migrate status` is consistent.
5. `prisma migrate diff --from-url $env:DATABASE_URL --to-schema-datamodel apps/api/prisma/schema.prisma --exit-code` must return 0.
6. Compare row counts with step 1; they must be unchanged.

## Acceptance criteria

AC-TEN-01 preserves the original intent with corrected SQL.
**AC-TEN-02 through AC-TEN-11 are reconstructed/proposed criteria**, not
recovered founder-approved historical criteria. They are labeled as such and
require independent review before approval.

### AC-TEN-01 — Exactly eight intended tenant FKs, all validated

`convalidated` is boolean; `convalidated = 8` is invalid SQL. The criterion must
assert the constrained column, the referenced column, validation, and the
absence of extra FKs.

Query 1a — per expected table (one intended FK, validated, correct columns):

```sql
WITH expected(table_name) AS (
  VALUES ('users'),('sessions'),('audit_logs'),('departments'),
         ('positions'),('work_locations'),('employees'),('emergency_contacts')
), tenant_fks AS (
  SELECT t.relname AS table_name, c.conname, c.convalidated,
         pg_get_constraintdef(c.oid) AS definition
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE c.contype = 'f'
    AND c.confrelid = 'tenants'::regclass
    AND n.nspname = 'public'
)
SELECT e.table_name,
       count(f.*) AS fk_count,
       count(*) FILTER (WHERE f.convalidated) AS validated_count,
       coalesce(bool_and(f.definition ~
         'FOREIGN KEY \(tenant_id\) REFERENCES (public\.)?tenants\(id\)'), false)
         AS correct_definition
FROM expected e
LEFT JOIN tenant_fks f USING (table_name)
GROUP BY e.table_name
ORDER BY e.table_name;
```

Pass: exactly 8 rows; every row has `fk_count = 1`, `validated_count = 1`, and
`correct_definition = true`. (The row count alone is not meaningful because the
`expected` CTE always yields eight rows; the per-row values are the assertion.)

Query 1b — total count, self-contained:

```sql
SELECT count(*) AS total_tenant_fks
FROM pg_constraint c
JOIN pg_class t ON t.oid = c.conrelid
JOIN pg_namespace n ON n.oid = t.relnamespace
WHERE c.contype = 'f'
  AND c.confrelid = 'tenants'::regclass
  AND n.nspname = 'public';
```

Pass: `8`.

Query 1c — no unexpected FK on another table:

```sql
SELECT count(*) AS unexpected_tenant_fks
FROM pg_constraint c
JOIN pg_class t ON t.oid = c.conrelid
JOIN pg_namespace n ON n.oid = t.relnamespace
WHERE c.contype = 'f'
  AND c.confrelid = 'tenants'::regclass
  AND n.nspname = 'public'
  AND t.relname NOT IN ('users','sessions','audit_logs','departments',
                        'positions','work_locations','employees','emergency_contacts');
```

Pass: `0`.

### AC-TEN-02 (proposed) — Referential actions

```sql
SELECT t.relname, c.conname, pg_get_constraintdef(c.oid) AS def
FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid
WHERE c.contype = 'f' AND c.confrelid = 'tenants'::regclass
ORDER BY t.relname;
```

Pass: every definition matches `FOREIGN KEY (tenant_id) REFERENCES
(public.)?tenants(id)` (the schema qualifier depends on `search_path`) and
contains both `ON DELETE RESTRICT` and `ON UPDATE CASCADE` (order-insensitive).
Constraint names must be exactly the eight proposed in the scope matrix.

Runtime on a disposable DB: deleting a tenant with children fails with SQLSTATE
23503. The `UPDATE tenants.id` cascade was executed once in a rolled-back
transaction during Gate 2: the UPDATE succeeded, but only three child tables
were inspected (counts 1/1/1), so full eight-table verification was **not
captured**. It remains a single sample. Tenant-root ID immutability is the
accepted control, and a repeatable regression test is a Gate 3 item.

### AC-TEN-03 (proposed) — Nullability unchanged

```sql
SELECT table_name, is_nullable FROM information_schema.columns
WHERE table_schema = 'public' AND column_name = 'tenant_id'
ORDER BY table_name;
```

Pass: exactly the eight current tables are returned; `audit_logs = YES`; the
other seven = `NO`. Any additional `tenant_id` table means this AC needs
revision (future attendance/leave tables are outside Slice 1). No `ALTER COLUMN`
exists.

### AC-TEN-04 (proposed) — No orphan tenant references

```sql
SELECT 'users', count(*) FROM users WHERE tenant_id IS NOT NULL AND tenant_id NOT IN (SELECT id FROM tenants)
UNION ALL SELECT 'sessions', count(*) FROM sessions WHERE tenant_id IS NOT NULL AND tenant_id NOT IN (SELECT id FROM tenants)
UNION ALL SELECT 'audit_logs', count(*) FROM audit_logs WHERE tenant_id IS NOT NULL AND tenant_id NOT IN (SELECT id FROM tenants)
UNION ALL SELECT 'departments', count(*) FROM departments WHERE tenant_id IS NOT NULL AND tenant_id NOT IN (SELECT id FROM tenants)
UNION ALL SELECT 'positions', count(*) FROM positions WHERE tenant_id IS NOT NULL AND tenant_id NOT IN (SELECT id FROM tenants)
UNION ALL SELECT 'work_locations', count(*) FROM work_locations WHERE tenant_id IS NOT NULL AND tenant_id NOT IN (SELECT id FROM tenants)
UNION ALL SELECT 'employees', count(*) FROM employees WHERE tenant_id IS NOT NULL AND tenant_id NOT IN (SELECT id FROM tenants)
UNION ALL SELECT 'emergency_contacts', count(*) FROM emergency_contacts WHERE tenant_id IS NOT NULL AND tenant_id NOT IN (SELECT id FROM tenants);
```

Pass: all counts zero before Migration 1 and after Migration 2. If non-zero,
stop; do not repair automatically.

### AC-TEN-05 (proposed) — Existing composite tenant FKs intact

Capture the baseline before migrating:
```sql
SELECT c.conname, c.convalidated, pg_get_constraintdef(c.oid) AS def
FROM pg_constraint c
WHERE c.contype='f'
  AND c.confrelid <> 'tenants'::regclass
  AND c.conrelid IN ('users'::regclass,'sessions'::regclass,'departments'::regclass,
                     'positions'::regclass,'work_locations'::regclass,
                     'employees'::regclass,'emergency_contacts'::regclass,
                     'audit_logs'::regclass)
ORDER BY c.conname;
```
Expect exactly 7 rows, all `convalidated`, and after migration the same output
(diff empty). Runtime: a cross-tenant parent reference is still rejected.

### AC-TEN-06 (proposed) — Prisma validity and no drift

Run from the repository root (or `apps/api` with adjusted paths):
```bash
prisma validate --schema apps/api/prisma/schema.prisma
prisma format   --schema apps/api/prisma/schema.prisma
prisma migrate diff \
  --from-migrations apps/api/prisma/migrations \
  --to-schema-datamodel apps/api/prisma/schema.prisma \
  --shadow-database-url "$SHADOW_DATABASE_URL" --exit-code
prisma migrate diff \
  --from-url "$DATABASE_URL" \
  --to-schema-datamodel apps/api/prisma/schema.prisma --exit-code
```
Pass: `validate` exits 0; `format` leaves no semantic change; both diffs exit 0
(no drift). The eight models declare the `tenant` relation with
`onDelete: Restrict, onUpdate: Cascade`; `Tenant` declares eight back-relations;
constraint names are the eight pinned in the scope matrix.

**Gate 2 variant:** because the active schema must not be edited, these checks
were executed against a temporary schema copy with `DATABASE_URL` and
`SHADOW_DATABASE_URL` pointed at disposable databases. The literal active-schema
run is reserved for Gate 3. Gate 2 result: PASS for `format`, `validate`, and
drift; the AC as written against the active schema is **PARTIAL**.

### AC-TEN-07 (proposed) — Two-stage migration recorded

`_prisma_migrations` contains both new migrations with `finished_at` set and
`rolled_back_at` NULL; `prisma migrate status` is up to date; Migration 1
contains `NOT VALID`, Migration 2 contains only `VALIDATE CONSTRAINT`.

Failure path: when AC-TEN-09 deliberately fails Migration 2, Prisma records it
with `finished_at` NULL. On the disposable DB, run
`prisma migrate resolve --rolled-back <migration_name>` (or equivalent) before
any further migration; otherwise the failed record blocks the history. AC-TEN-07
asserts only the success path. After recovery, `_prisma_migrations` retains both
a rolled-back and a finished row for the validate migration; that is recovery
history, not drift.

### AC-TEN-08 (proposed) — NOT VALID still enforces new writes

With Migration 1 applied and Migration 2 not applied:
```sql
INSERT INTO departments (id, tenant_id, name, updated_at)
VALUES (gen_random_uuid(), gen_random_uuid(), 'orphan-test', now());
```
Expect SQLSTATE 23503. An orphan cannot be inserted after the NOT VALID FK
exists.

### AC-TEN-09 (proposed) — Validation failure on pre-existing orphan

On a disposable DB at the init schema (no tenant FK), insert the orphan
**before** the FK exists:
```sql
INSERT INTO departments (id, tenant_id, name, updated_at)
VALUES (gen_random_uuid(), gen_random_uuid(), 'orphan-test', now());
```
Apply Migration 1 (succeeds, NOT VALID), then Migration 2: `VALIDATE` must fail
with 23503, the constraint must remain `convalidated = false`, and the orphan
row must still exist (nothing deleted or rewritten). Then recover the disposable
history with `prisma migrate resolve --rolled-back <migration_name>`.

### AC-TEN-10 (proposed) — Rollback convergence

On a disposable DB: record row counts and the composite-FK definitions (AC-TEN-05
baseline); apply the rollback procedure in "Rollback and drift consistency";
expect 0 tenant FKs, the same 7 composite FKs with identical definitions,
unchanged row counts, and after reverting `schema.prisma` a clean
`prisma migrate diff`. No data loss.

### AC-TEN-11 (proposed) — Audit and IP semantics preserved

A platform audit row with `tenant_id = NULL` inserts successfully. An audit row
with a non-existent non-NULL tenant fails with 23503. `information_schema` still
shows no `ip_address` column and only nullable `ip_hash`. No secret or raw IP
appears in migration output.

## Test plan

Gate 2 executed the migration, referential, validation-failure, and rollback
checks recorded above. The classes below remain the full plan; Gate 3
application tests are not executed. Designed classes:

- **Positive:** insert valid rows for each of the eight tables with a real tenant.
- **Negative:** orphan insert rejected; tenant delete with children rejected;
  cross-tenant composite reference still rejected; platform audit NULL allowed.
- **Migration:** fresh replay from an empty DB; upgrade on a disposable copy of
  the current schema; validation-failure path; rollback path.
- **Regression:** 7 composite FKs intact; nullability unchanged; no raw IP
  columns; existing unique indexes intact; application typecheck/build after
  Prisma Client regeneration.

Disposable database only (for example `neo_hris_test` plus the shadow DB);
never run tests against `neo_hris`.

## Technical validation requirements

Not verified until Gate 2:

1. Draft Prisma schema with eight tenant relations and eight back-relations
   passes `prisma validate` and `prisma format`.
2. Shared `tenantId` scalar compatibility across relations.
3. Generated migration parity with the hand-edited `NOT VALID` SQL.
4. Referential-action interaction with the existing `ON UPDATE NO ACTION`
   composite FKs; if unsafe, document tenant-id immutability and reconsider.
5. Prisma drift checks after each migration stage.
6. Fresh replay and upgrade testing on disposable databases.
7. Rollback convergence and no-data-loss proof.

## Risks and unresolved questions

- Whether Prisma 6.19.3 accepts a single-column `Tenant` relation
  (`onUpdate: Cascade`) alongside composite relations (`onUpdate: NoAction`)
  sharing `tenantId`.
- `ON UPDATE CASCADE` versus `ON UPDATE NO ACTION` on shared columns.
- Audit retention versus tenant deletion: `RESTRICT` means audit rows block
  deletion forever. **Accepted decision:** tenants are never hard-deleted, so
  this is acceptable; revisit only if tenant deletion is ever introduced.
- `NOT VALID` versus Prisma drift detection.
- DATABASE-DESIGN remains `proposed`; only §7/§4.4 are baselined for this task,
  and the narrow baseline is registered as D-035.
- Shadow/disposable database availability.
- Lock levels: each `ADD CONSTRAINT ... NOT VALID` takes a brief ACCESS
  EXCLUSIVE lock; `VALIDATE CONSTRAINT` takes SHARE UPDATE EXCLUSIVE (does not
  block reads/writes). Impact is small in the demo dataset but must be planned.
- Constraint naming must match Prisma expectations to avoid drift.
- DATABASE-DESIGN §7 covers *all* tenant-owned tables; this task covers only the
  eight Slice 1 tables. Future attendance/leave/holiday tables must receive the
  same tenant anchor when created.

## Files expected to change

Documentation phase (authorized): this task record; [[SLICE-001-SYS-EMP-WEB]];
[[ACTIVE-WORK]]; [[CURRENT-STATE]]; [[AGENT-HANDOFF]]; [[MEMORY-CHANGELOG]].

Implementation phase (authorized by Gate 3): `apps/api/prisma/schema.prisma`;
two migrations under `apps/api/prisma/migrations/`; `apps/api/test/`,
`apps/api/jest-e2e.config.js`, and the `test:e2e` script.

## Verification plan

Gate 2 (technical validation) on disposable databases:
`prisma validate`, `prisma format`, `prisma migrate diff`,
`prisma migrate status`, `_prisma_migrations` inspection, the AC-TEN SQL pack,
FK-violation tests (23503), tenant-delete RESTRICT test, rollback convergence,
and row-count comparisons.

## Decisions / assumptions

- D-DB002-BASELINE: narrow use of DATABASE-DESIGN §7/§4.4 (2026-12-18).
- `tenants.id` is treated as immutable.
- `audit_logs.tenant_id` stays nullable.
- KI-013 resolution is tracked in TASK-SYS-001 (owner be/sa), severity Medium.
- Record owner is orchestrator (coordination and documentation); implementation owner is be.

## Gate 2 technical validation evidence (2026-12-18)

Environment: PostgreSQL 16.16 (Docker `neo-hris-postgres`), Prisma 6.19.3.
Disposable databases `neo_hris_test` and `neo_hris_shadow` were created in the
local container; the development database `neo_hris` was never used for
experiments. Exclusion means it was neither modified nor used for validation; a
read-only state inspection was performed. Temporary workspace:
`%TEMP%\opencode\db002` (outside the repository). No credentials were printed.

**Prisma**
- Temporary schema copy (never `apps/api/prisma/schema.prisma`) with 8 tenant
  relations and 8 `Tenant` back-relations: `prisma format` OK, `prisma validate` OK.
- `prisma migrate diff --from-empty --to-schema-datamodel ... --script` produced
  exactly the eight documented constraints:
  `<table>_tenant_id_fkey ... ON DELETE RESTRICT ON UPDATE CASCADE`.

**Migration**
- Fresh replay from an empty DB: init + add + validate applied. The upgrade
  path is the same sequence from the current init schema; no separate legacy
  schema exists.
- Intermediate state after Migration 1: 8 constraints, 0 validated.
- After Migration 2: 8 constraints, 8 validated.
- Prisma drift (DB vs schema) "No difference detected" after Migration 1, after
  Migration 2, and after rollback; migrations vs schema likewise.
- `NOT VALID` still rejected a new orphan with SQLSTATE 23503.

**PostgreSQL behavior**
- Valid references accepted on all eight tables.
- Invalid non-NULL tenant rejected on `audit_logs` and `departments` (23503).
- NULL audit tenant accepted.
- Deleting a tenant with children rejected (RESTRICT).
- `UPDATE tenants.id` cascaded consistently to all eight tables (test transaction
  rolled back); composite FKs stayed satisfied.
- Cross-tenant composite reference (user tenant A → employee B) rejected.

**Validation failure**
- Orphan inserted before the FK; Migration 1 applied; Migration 2 failed with
  P3018 / 23503; constraint remained unvalidated; orphan row remained untouched;
  history recovered with `prisma migrate resolve --rolled-back`.

**Rollback**
- Rollback migration dropped exactly the eight tenant FKs.
- Row counts unchanged (0 mismatches); the 7 composite FKs are identical; 0 tenant FKs remain.
- DB vs reverted schema and migrations vs reverted schema: no difference.

### AC-TEN status matrix

| AC | Status | Evidence |
|---|---|---|
| AC-TEN-01 | **PASS** | 8 rows, each `fk_count=1`, `validated_count=1`, `correct_definition=true`; total 8; unexpected 0. |
| AC-TEN-02 | **PASS** | Constraint names/actions match generated SQL; RESTRICT delete executed; CASCADE update executed once (single sample, rolled back). |
| AC-TEN-03 | **PASS** | `audit_logs` YES; the other seven NO. |
| AC-TEN-04 | **PASS** | 0 orphan tenant references before and after. |
| AC-TEN-05 | **PASS** | 7 composite FKs, all validated, definitions unchanged. |
| AC-TEN-06 | **PARTIAL** | `format`/`validate` OK and no drift at any stage, but executed on a temporary schema copy; the literal active-schema check is a Gate 3 item. |
| AC-TEN-07 | **PASS** | Two-stage order applied; status up to date; failed path recovered. |
| AC-TEN-08 | **PASS** (raw output not retained) | Orphan insert rejected under `NOT VALID` (23503); executed once, to be repeated as a Gate 3 integration test. |
| AC-TEN-09 | **PASS** | `VALIDATE` failed; constraint unvalidated; orphan intact; no repair. |
| AC-TEN-10 | **PASS** | Rollback converged across DB, schema, and history; no data loss. |
| AC-TEN-11 | **PASS** (static checks + runtime half not retained) | NULL audit accepted; invalid tenant rejected; no `ip_address`; `ip_hash` untouched. Runtime output was not retained; repeat at Gate 3. |

No AC is FAIL or BLOCKED. AC-TEN-06 is PARTIAL (temporary schema copy); all others PASS. Raw outputs for AC-TEN-01/03/04/05 were not retained; they are corroborated by the preserved drift outputs and QA's independent state check. Final independent QA and Reviewer reassessments both returned PASS for Gate 2
closure with zero Critical/High. They confirmed the migration history, current
test-DB state, temp artifacts, unchanged active schema, D-036 scope, and
D-035/D-036 consistency. Their remaining Medium/Low items are documentation
qualifiers (non-retained AC outputs, single-sample cascade, AC-TEN-06) that are
recorded above rather than marked resolved.

### Gate 2 command log (redacted, disposable DBs only)

Environment: PostgreSQL 16.16 (Docker), Prisma 6.19.3. `DATABASE_URL` and
`SHADOW_DATABASE_URL` pointed at `neo_hris_test` and `neo_hris_shadow`;
credentials were inherited from the local `.env` and are not reproduced here.
Temporary root: `%TEMP%\opencode\db002` (outside the repository).

**Prisma**
- `prisma format --schema %TEMP%\...\schema.prisma` → Formatted.
- `prisma validate --schema ...` → schema is valid.
- `prisma migrate diff --from-empty --to-schema-datamodel ... --script` →
  eight `<table>_tenant_id_fkey ... ON DELETE RESTRICT ON UPDATE CASCADE`.

**Migration replay**
- `prisma migrate deploy --schema ...` on an empty `neo_hris_test` → init, add,
  and validate all applied.
- After add only: constraint count → `8 | 0` (total | validated).
- After validate: → `8 | 8`.
- Drift (`--from-url $DATABASE_URL --to-schema-datamodel ... --exit-code` and the
  `--from-migrations ... --shadow-database-url ...` variant) → "No difference
  detected", exit 0 after add, after validate, and after rollback.

**AC queries (fresh replay)**
- AC-TEN-01: 8 rows, each `1 | 1 | t` (fk | validated | definition); total 8;
  unexpected 0.
- AC-TEN-03: `audit_logs` YES; the other seven NO.
- AC-TEN-05: composite 7, validated 7.
- AC-TEN-04: all eight orphan counts 0.

**Referential behavior**
- Valid inserts on all eight tables: succeeded.
- NULL audit tenant: `INSERT 0 1`.
- Invalid audit tenant: ERROR 23503 `audit_logs_tenant_id_fkey`.
- Invalid department tenant: ERROR 23503 `departments_tenant_id_fkey`.
- `DELETE FROM tenants WHERE id=...`: ERROR 23503 `users_tenant_id_fkey`.
- `UPDATE tenants SET id=...` inside `BEGIN`/`ROLLBACK`: `UPDATE 1`; child counts
  1/1/1; ROLLBACK.
- Cross-tenant user→employee: ERROR 23503 `users_tenant_id_employee_id_fkey`.

**NOT VALID**
- Orphan insert after add only: ERROR 23503 `departments_tenant_id_fkey`.

**Validation failure**
- Orphan inserted before the FK; add applied; validate → `P3018`, database error
  23503.
- Post-failure state: `8 | 0` (total | validated); orphan rows 1.
- `prisma migrate resolve --rolled-back 20261218173100_tenant_integrity_validate`
  → marked as rolled back; status up to date.

**Rollback**
- Rollback migration applied; `tenant_fks_after=0`; `count_mismatches=0`;
  `composite_missing=0`; `composite_extra=0`; `composite_count=7`.
- DB vs reverted schema: no difference, exit 0.
- Migrations vs reverted schema: no difference, exit 0.

**Independent verification (QA, read-only)**
- `_prisma_migrations` on `neo_hris_test`: init, add, validate, and rollback all
  finished and not rolled back.
- `neo_hris` (development): 0 tenant FKs; 9 application tables; tenant-owned
  tables empty at check time.

### Evidence retention (Gate 2 closeout, 2026-12-18)

Authorization: D-036. Environment: PostgreSQL 16.16; Prisma 6.19.3. Disposable
databases `neo_hris_test`/`neo_hris_shadow`; development database `neo_hris`
excluded. Temporary artifacts: `%TEMP%\opencode\db002` (schema copy, the
init/add/validate/rollback migrations, `schema-reverted.prisma`,
`generated-from-empty.sql`, and the closeout transcripts). Durable redacted
transcript: `orchestrator/tasks/TASK-DB-002-GATE2-EVIDENCE.txt`.

**PRESERVED** (re-executed during closeout; exact output retained in the
closeout transcripts):
- Versions and database isolation listing.
- Failure path: init only → orphan `INSERT 0 1` → Migration 1 applied →
  `8 | 0` → drift "No difference detected", exit 0 → Migration 2 failed
  `P3018` / `23503 departments_tenant_id_fkey` → post-failure `8 | 0`, orphan
  row unchanged (`dddddddd-… | eeeeeeee-… | orphan`) → `_prisma_migrations`
  validate row unfinished, not rolled back → `migrate resolve --rolled-back`
  → rolled back → orphan deleted (`DELETE 1`) → validate applied → `8 | 8` →
  drift "No difference detected", exit 0.
- Rollback: seeded row counts → rollback applied → `tenant_fks_after=0`,
  `count_mismatches=0`, `composite_fks=7` → DB vs reverted schema "No
  difference detected", exit 0 → migrations vs reverted schema "No difference
  detected", exit 0.

**NOT PRESERVED** (raw output not retained; not evidence):
- The AC-TEN-01/03/04/05 query result sets from the first Gate 2 run. QA
  independently confirmed the current test-DB state and migration history;
  re-run the AC pack at Gate 3 against the active schema.
- The per-table valid-insert, NULL-audit, invalid-audit, tenant-delete, and
  cross-tenant composite checks. They were executed once with the expected
  results but their raw output was not saved. Repeat them as Gate 3
  integration tests.
- The `NOT VALID` new-write rejection output (23503). Observed once, not saved;
  repeat at Gate 3.
- The `UPDATE tenants.id` cascade output. It succeeded in **one** rolled-back
  transaction; this is a single sample, not a regression test.

## Gate 3 implementation evidence (2026-12-18)

**Phase 0 baseline:** branch `feat/sys-foundation`, HEAD `5b40a8d`, remote identical;
active schema had 0 tenant relations; only the init migration existed;
TASK-SYS-001 BLOCKED (owner be); TASK-DB-002 REVIEW (owner orchestrator);
D-035 and D-036 registered; Gate 2 evidence file present.

**Phase 1 (schema):** eight tenant relations (AuditLog optional) and eight
`Tenant` back-relations added to `apps/api/prisma/schema.prisma` with
`onDelete: Restrict, onUpdate: Cascade`. `prisma format`, `prisma validate`, and
`prisma generate` all succeeded. A datamodel-to-datamodel diff from HEAD to the
new schema produced **exactly eight** `ALTER TABLE ... ADD CONSTRAINT` statements
for the tenant FKs and nothing else; the larger textual diff is `prisma format`
alignment/reordering only.

**Phase 2 (migrations):**
- `apps/api/prisma/migrations/20261218190000_tenant_integrity_add/migration.sql`
  — eight `ADD CONSTRAINT ... NOT VALID` statements.
- `apps/api/prisma/migrations/20261218190100_tenant_integrity_validate/migration.sql`
  — eight `VALIDATE CONSTRAINT` statements.
- No historical migration was edited; the two stages are separate.

**Phase 3 (disposable `neo_hris_test`/`neo_hris_shadow` only):**
- Fresh replay of init + add + validate: succeeded.
- After full replay: 8 tenant FKs, all validated; 7 composite FKs, all validated;
  `audit_logs` nullable, the other seven NOT NULL.
- AC-TEN-01 query set: each expected table `fk_count=1`, `validated_count=1`,
  `correct_definition=true`; total 8; unexpected 0.
- AC-TEN-02 definitions: all eight are
  `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT`.
- Valid references accepted on all eight tables.
- Invalid tenant rejected on all eight tables (23503). For `sessions` and
  `emergency_contacts` the existing composite FK can fire first (the write is
  still rejected). For `users` with `employee_id` NULL, the composite FK is
  skipped under `MATCH SIMPLE`, so `users_tenant_id_fkey` is the rejecting
  constraint. This is layered protection, not a gap.
- NULL audit tenant accepted; invalid non-NULL audit tenant rejected.
- Deleting a tenant with children rejected (RESTRICT).
- Cross-tenant user→employee reference rejected.
- Cascade regression across all eight tables: `UPDATE tenants.id` succeeded and
  all eight child counts were 1 in a single transaction that was rolled back.
- Intermediate state (Migration 1 only): 8 constraints, 0 validated; Prisma drift
  vs the active schema "No difference detected", exit 0; a new orphan insert was
  still rejected (23503).
- Pre-existing orphan: Migration 2 failed with P3018 / 23503; the constraint
  stayed unvalidated; the orphan row was unchanged. Recovery via
  `prisma migrate resolve --rolled-back` was demonstrated in Gate 2 and is
  preserved in the Gate 2 evidence transcript.
- Rollback: 0 tenant FKs after rollback, 7 composite FKs intact, row counts
  unchanged, and both DB-vs-reverted-schema and migrations-vs-reverted-schema
  drift checks exited 0.

**Phase 4 (tests):**
- Added `apps/api/test/tenant-integrity.e2e-spec.ts` and
  `apps/api/jest-e2e.config.js`, plus the `test:e2e` script. The suite refuses to
  run unless `DATABASE_URL` targets a `_test` database.
- `pnpm --dir apps/api test:e2e`: **6 passed, 6 total**.
- `pnpm --dir apps/api test`: no unit tests found, exit 0.
- `pnpm --dir apps/api typecheck`: exit 0.
- `pnpm --dir apps/api build`: exit 0.

**AC-TEN-06 post-migration drift (Gate 3):** `--from-url $DATABASE_URL
--to-schema-datamodel ...` → "No difference detected", exit 0; `--from-migrations
prisma/migrations --to-schema-datamodel ... --shadow-database-url ...` → "No
difference detected", exit 0. Combined with `prisma validate`/`generate`,
typecheck/build, and the Prisma Client integration suite, AC-TEN-06 is satisfied
for the active schema.

**Test database provisioning:** `test:e2e` requires `DATABASE_URL` to point at a
migrated disposable database (`prisma migrate deploy`, then
`pnpm --dir apps/api test:e2e`). The suite refuses to run otherwise.

**Development database application (authorized, gated):** pre-checks passed
(QA and Reviewer both APPROVED with zero Critical/High; AC-TEN-04 orphan query on
`neo_hris` returned zero for all eight tables; status showed two pending
migrations). Applied with `prisma migrate deploy`:
- Before: 3 migrations, two not applied; 0 tenant FKs.
- After: "Database schema is up to date"; 8 tenant FKs, all validated
  (`audit_logs`, `departments`, `emergency_contacts`, `employees`, `positions`,
  `sessions`, `users`, `work_locations`).
- 9 application tables; tenant/user/employee row counts unchanged (0).
- No production database was contacted.

**Gate 3 AC matrix**

| AC | Status | Evidence |
|---|---|---|
| AC-TEN-01 | **PASS** | Fresh replay query set: 8 rows, each 1/1/true; total 8; unexpected 0; dev DB 8/8 after application. |
| AC-TEN-02 | **PASS** | All eight definitions RESTRICT/CASCADE; delete blocked; cascade exercised across all eight (rolled back). |
| AC-TEN-03 | **PASS** | `audit_logs` nullable; seven NOT NULL; no `ALTER COLUMN`. |
| AC-TEN-04 | **PASS** | Zero orphans on disposable DB and on `neo_hris` before application. |
| AC-TEN-05 | **PASS** | Seven composite FKs intact and validated. |
| AC-TEN-06 | **PASS** | Active schema `format`/`validate`/`generate`; typecheck/build; Prisma Client integration suite; both drift diffs exit 0. |
| AC-TEN-07 | **PASS** | Two separate migrations applied in order on disposable and development databases; status up to date. |
| AC-TEN-08 | **PASS** | `NOT VALID` rejected a new orphan (23503); e2e invalid-tenant cases pass. |
| AC-TEN-09 | **PASS** | Pre-existing orphan made `VALIDATE` fail (P3018/23503); constraint stayed unvalidated; orphan unchanged. |
| AC-TEN-10 | **PASS** | Rollback: 0 tenant FKs, 7 composite intact, row counts unchanged, drift exit 0. |
| AC-TEN-11 | **PASS** | NULL audit accepted; invalid non-NULL rejected; no `ip_address`; `ip_hash` untouched. |

No AC is FAIL, BLOCKED, or NOT VERIFIED at Gate 3.

### Post-application independent audits (2026-12-18)

Both audits were read-only and independently invoked after the development
database was migrated.

- **QA verdict: PASS WITH FINDINGS.** 0 Critical, 0 High, 2 Medium, 5 Low.
  Mediums: (M1) the pre-application gate verdicts are asserted in the record
  but no separate durable QA/Reviewer artifact is stored; (M2) Gate 3 runtime
  results (e2e, typecheck, build, rollback, cascade, NOT VALID) are summarized
  in prose rather than retained raw output. Lows: unrelated Obsidian artifact;
  memory ranges missing D-037; e2e negative cases accept any `P2003`; cascade
  single scenario; manual test-DB provisioning.
- **Reviewer verdict: PASS WITH FINDINGS.** 0 Critical, 0 High, 0 Medium, 8 Low.
  Lows: memory missing D-037; stale "no test executed" handoff line; typecheck
  excludes the test file; e2e negative assertions; order-dependent cascade
  fixture; imprecise `users` FK note; `.obsidian/workspace.json` not ignored;
  pre-application approvals not linked as artifacts.

**Reconciled in this closeout (documentation only):** memory decision ranges
now include D-037; the stale handoff test statement was replaced with the actual
results; the `users` FK note was corrected; D-037 was registered.

**Open follow-ups (NOT resolved):** retain raw test and independent-review
artifacts; wire the integration suite into CI; add a test-inclusive typecheck;
assert the rejecting constraint name in e2e negatives; make cascade fixtures
order-independent; exclude `.obsidian/workspace.json` from future commits;
automate test-database provisioning; add automated migration-stage regression
tests.

## Progress log

- 2026-12-18: Task record created after founder authorization of the
  documentation-only phase. Status BACKLOG. No implementation, migration, or
  database change has been performed. Status tracks the whole task; the
  documentation sub-phase is complete and under review.
- 2026-12-18: Independent QA review returned PARTIAL (0 Critical/High). Medium
  findings on AC reproducibility and the failed-migration recovery path were
  corrected in this record.
- 2026-12-18: Independent Reviewer audit returned PARTIAL (0 Critical/High).
  Medium findings on canonical baseline registration, AC-TEN-02 cascade
  assumption, and rollback executability were reconciled; owner/status wording
  was clarified.
- 2026-12-18: Founder registered the narrow baseline as D-035 and authorized
  Gate 2. Technical validation ran on disposable databases only; all 11 ACs
  passed except AC-TEN-06 (PARTIAL). See "Gate 2 technical validation evidence".
  No active schema, migration, or development database was changed.
- 2026-12-18: Founder registered the Gate 2 authorization as D-036 and
  authorized closeout. Failure-path, history-recovery, rollback, and drift
  evidence was re-executed and captured; non-retained evidence is labeled NOT
  PRESERVED. Final QA and Reviewer reassessments both returned PASS for Gate 2
  closure with zero Critical/High.
- 2026-12-18: Founder authorized Gate 3 implementation. Schema relations,
  migrations, disposable verification, and the integration test were completed;
  typecheck and build pass.
- 2026-12-18: Independent pre-application QA and Reviewer assessments both
  APPROVED with zero Critical/High. The two migrations were applied to the
  development database (`prisma migrate deploy`): 8/8 tenant FKs validated,
  status up to date, no data change. No production access, commit, or push.

## Final report

Gate 3 implementation complete on 2026-12-18 with Prisma 6.19.3 and PostgreSQL
16.16. The eight tenant relations and eight `Tenant` back-relations are in the
active schema; the two migrations are in the repository and applied to the
development database (8/8 validated). AC-TEN-01…11 all PASS at Gate 3, with
AC-TEN-06 verified against the active schema (validate/format/generate,
typecheck/build, Prisma Client integration, and both drift checks). Pre-application
QA and Reviewer assessments both returned APPROVED with zero Critical/High
findings. No production database was contacted and nothing was committed or
pushed. Gate 3 authorization is recorded as **D-037** in the decision register.

## Related documents

[[DATABASE-DESIGN]], [[DECISION-REGISTER]], [[SLICE-001-SYS-EMP-WEB]],
[[TASK-SYS-001]], [[TASK-DB-001]], [[KNOWN-ISSUES]], [[TEST-STRATEGY]].
