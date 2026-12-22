-- Work-location attendance policy overrides (D-006, D-055).
-- NULL means "use the tenant default". Prisma cannot express a nullable scalar
-- list, so working_days is nullable in SQL while the Prisma field defaults to [].

-- AlterTable
ALTER TABLE "work_locations" ADD COLUMN     "late_grace_minutes" INTEGER,
ADD COLUMN     "work_end_time" TIME(6),
ADD COLUMN     "work_start_time" TIME(6),
ADD COLUMN     "working_days" SMALLINT[] DEFAULT ARRAY[]::SMALLINT[];
