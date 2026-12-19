-- TASK-DB-002 Migration 2: validate the eight tenant foreign keys.
-- Fails if any pre-existing orphan tenant reference exists. No automatic repair.
ALTER TABLE "users" VALIDATE CONSTRAINT "users_tenant_id_fkey";
ALTER TABLE "sessions" VALIDATE CONSTRAINT "sessions_tenant_id_fkey";
ALTER TABLE "audit_logs" VALIDATE CONSTRAINT "audit_logs_tenant_id_fkey";
ALTER TABLE "departments" VALIDATE CONSTRAINT "departments_tenant_id_fkey";
ALTER TABLE "positions" VALIDATE CONSTRAINT "positions_tenant_id_fkey";
ALTER TABLE "work_locations" VALIDATE CONSTRAINT "work_locations_tenant_id_fkey";
ALTER TABLE "employees" VALIDATE CONSTRAINT "employees_tenant_id_fkey";
ALTER TABLE "emergency_contacts" VALIDATE CONSTRAINT "emergency_contacts_tenant_id_fkey";
