-- Attendance MVP foundation (D-006, D-055, D-056).
-- Adds tenant attendance policy defaults plus append-only events and the
-- derived daily projection. Timestamps are UTC TIMESTAMPTZ.

-- CreateEnum
CREATE TYPE "attendance_event_type" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "attendance_source" AS ENUM ('GPS');

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "annual_leave_entitlement_days" DECIMAL(5,1) NOT NULL DEFAULT 12,
ADD COLUMN     "default_gps_accuracy_threshold_m" DECIMAL(6,2) NOT NULL DEFAULT 50,
ADD COLUMN     "default_gps_radius_m" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "default_late_grace_minutes" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "default_timezone" TEXT NOT NULL DEFAULT 'Asia/Jakarta',
ADD COLUMN     "default_work_end_time" TIME(6) NOT NULL DEFAULT '17:00'::time,
ADD COLUMN     "default_work_start_time" TIME(6) NOT NULL DEFAULT '08:00'::time,
ADD COLUMN     "default_working_days" SMALLINT[] DEFAULT ARRAY[1, 2, 3, 4, 5]::SMALLINT[];

-- CreateTable
CREATE TABLE "attendance_events" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "type" "attendance_event_type" NOT NULL,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" "attendance_source" NOT NULL DEFAULT 'GPS',
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "accuracy_m" DECIMAL(6,2),
    "work_location_id" UUID,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_days" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "work_date" DATE NOT NULL,
    "first_clock_in_at" TIMESTAMPTZ(6),
    "last_clock_out_at" TIMESTAMPTZ(6),
    "is_late" BOOLEAN NOT NULL DEFAULT false,
    "late_minutes" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "attendance_days_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "attendance_events_tenant_id_employee_id_occurred_at_idx" ON "attendance_events"("tenant_id", "employee_id", "occurred_at" DESC);

-- CreateIndex
CREATE INDEX "attendance_events_tenant_id_occurred_at_idx" ON "attendance_events"("tenant_id", "occurred_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "attendance_events_tenant_id_employee_id_idempotency_key_key" ON "attendance_events"("tenant_id", "employee_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "attendance_days_tenant_id_work_date_idx" ON "attendance_days"("tenant_id", "work_date");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_days_tenant_id_employee_id_work_date_key" ON "attendance_days"("tenant_id", "employee_id", "work_date");

-- AddForeignKey
ALTER TABLE "attendance_events" ADD CONSTRAINT "attendance_events_tenant_id_employee_id_fkey" FOREIGN KEY ("tenant_id", "employee_id") REFERENCES "employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "attendance_events" ADD CONSTRAINT "attendance_events_tenant_id_work_location_id_fkey" FOREIGN KEY ("tenant_id", "work_location_id") REFERENCES "work_locations"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "attendance_events" ADD CONSTRAINT "attendance_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_days" ADD CONSTRAINT "attendance_days_tenant_id_employee_id_fkey" FOREIGN KEY ("tenant_id", "employee_id") REFERENCES "employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "attendance_days" ADD CONSTRAINT "attendance_days_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
