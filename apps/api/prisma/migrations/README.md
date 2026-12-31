---
id: API-MIGRATIONS-README
type: engineering-guide
status: draft
owner: orchestrator
updated: 2026-12-30
tags: [hris, prisma]
---

# Prisma migrations

See [[DEVELOPMENT]] for current local database setup and migration commands.

## Historical initial migration guidance

The initialization command and first index examples below document the original design setup. The initial migration is already tracked in this repository.

The schema is in `../schema.prisma`. Migrations require a running PostgreSQL
(start it from the repository root with `pnpm db:up`) and the workspace install.

```bash
pnpm prisma:migrate -- --name init
```

## Partial unique indexes (raw SQL)

Prisma's schema language cannot express partial unique indexes. After the
initial migration is generated, add the following SQL to the migration (or a
follow-up migration) so the database enforces the same rules as the design:

```sql
-- Optional: replace the plain unique Prisma emits for the 1:1 User<->Employee
-- relation with a partial unique index. PostgreSQL already treats NULLs as
-- distinct, so the plain @@unique([tenant_id, employee_id]) permits many
-- unlinked users; the partial index is smaller and matches the design exactly.
DROP INDEX IF EXISTS users_tenant_id_employee_id_key;
CREATE UNIQUE INDEX users_tenant_id_employee_id_key
  ON users (tenant_id, employee_id)
  WHERE employee_id IS NOT NULL;

-- At most one primary emergency contact per employee.
CREATE UNIQUE INDEX emergency_contacts_one_primary_key
  ON emergency_contacts (tenant_id, employee_id)
  WHERE is_primary IS TRUE;
```

`users(tenant_id, employee_id)` is declared as `@@unique` in the Prisma schema
because Prisma requires the defining side of a 1:1 relation to be unique. The
raw partial index above is the design-preferred form.

`users(tenant_id, email)` is a plain unique constraint in the Prisma schema.
D-041 requires case-insensitive, tenant-scoped uniqueness instead of `citext`:

```sql
CREATE UNIQUE INDEX "users_tenant_id_lower_email_key"
  ON "users" ("tenant_id", lower("email"));
```

Prisma cannot express this expression index, so it lives in the
`20261221090000_users_email_functional_unique` migration as raw SQL. Prisma
ignores expression indexes when comparing the database with the datamodel
(verified 2026-12-21: `migrate diff` reported no difference after the index was
applied), so it does not appear as drift. `prisma migrate status` and
`migrate deploy` track it normally.

## Notes

- `employees` has no hard-delete path; departing employees move to
  `RESIGNED`/`INACTIVE` and set `deactivated_at`.
- `sessions` and `audit_logs` store only a keyed HMAC-SHA-256 `ip_hash`; raw IP
  addresses are never persisted.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Labelled initial migration guidance as historical. | orchestrator |
