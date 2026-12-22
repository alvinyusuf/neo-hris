-- DATABASE-DESIGN §6 / §4.9: at most one primary emergency contact per employee.
-- Prisma cannot express partial unique indexes, so this is raw SQL.

-- Pre-check (run before applying; must return zero rows):
--   SELECT tenant_id, employee_id, count(*)
--     FROM emergency_contacts WHERE is_primary
--    GROUP BY tenant_id, employee_id HAVING count(*) > 1;

CREATE UNIQUE INDEX "emergency_contacts_one_primary_key"
  ON "emergency_contacts" ("tenant_id", "employee_id")
  WHERE "is_primary" IS TRUE;
