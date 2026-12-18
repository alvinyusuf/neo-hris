# Prisma migrations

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
Email comparison should be case-insensitive; if the `citext` extension is
available, the migration should alter the column to `citext` (the Prisma schema
uses `text` so it validates without the extension).

## Notes

- `employees` has no hard-delete path; departing employees move to
  `RESIGNED`/`INACTIVE` and set `deactivated_at`.
- `sessions` and `audit_logs` store only a keyed HMAC-SHA-256 `ip_hash`; raw IP
  addresses are never persisted.
