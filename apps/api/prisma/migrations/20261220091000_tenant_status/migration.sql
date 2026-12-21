-- Migration B (D-042): tenant status for SYS-001.
-- DATABASE-DESIGN §4.1 defines tenant_status with ACTIVE/SUSPENDED and a
-- default of ACTIVE. Existing tenants receive the default.

-- CreateEnum
CREATE TYPE "tenant_status" AS ENUM ('ACTIVE', 'SUSPENDED');

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "status" "tenant_status" NOT NULL DEFAULT 'ACTIVE';
