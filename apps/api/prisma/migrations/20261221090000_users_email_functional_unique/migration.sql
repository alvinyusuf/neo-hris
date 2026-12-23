-- D-041: tenant-scoped, case-insensitive email uniqueness.
-- Prisma cannot express expression indexes; this index is intentionally kept as
-- raw SQL. It is independent of M3 and of the auth-attempt schema.

-- Pre-check (run before applying; must return zero rows):
--   SELECT tenant_id, lower(email), count(*)
--     FROM users GROUP BY tenant_id, lower(email) HAVING count(*) > 1;

CREATE UNIQUE INDEX "users_tenant_id_lower_email_key"
  ON "users" ("tenant_id", lower("email"));
