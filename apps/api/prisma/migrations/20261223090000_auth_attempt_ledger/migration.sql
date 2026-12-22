-- Migration C (D-042, D-051): durable authentication-attempt ledger.
-- tenant_id is nullable for pre-resolution attempts and extends the D-035
-- baseline for these two platform security tables under D-051.

-- CreateTable
CREATE TABLE "auth_attempts" (
    "id" UUID NOT NULL,
    "tenant_id" UUID,
    "identity_hash" TEXT NOT NULL,
    "identity_key_version" INTEGER NOT NULL,
    "failure_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(6),
    "window_started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "active_attempt_id" UUID,
    "active_attempt_expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "auth_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_attempt_events" (
    "attempt_id" UUID NOT NULL,
    "tenant_id" UUID,
    "identity_hash" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finalized_at" TIMESTAMPTZ(6),

    CONSTRAINT "auth_attempt_events_pkey" PRIMARY KEY ("attempt_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "auth_attempts_identity_hash_key" ON "auth_attempts"("identity_hash");

-- CreateIndex
CREATE INDEX "auth_attempts_tenant_id_idx" ON "auth_attempts"("tenant_id");

-- CreateIndex
CREATE INDEX "auth_attempts_locked_until_idx" ON "auth_attempts"("locked_until");

-- CreateIndex
CREATE INDEX "auth_attempts_updated_at_idx" ON "auth_attempts"("updated_at");

-- CreateIndex
CREATE INDEX "auth_attempt_events_tenant_id_idx" ON "auth_attempt_events"("tenant_id");

-- CreateIndex
CREATE INDEX "auth_attempt_events_identity_hash_idx" ON "auth_attempt_events"("identity_hash");

-- CreateIndex
CREATE INDEX "auth_attempt_events_created_at_idx" ON "auth_attempt_events"("created_at");

-- AddForeignKey
ALTER TABLE "auth_attempts" ADD CONSTRAINT "auth_attempts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_attempt_events" ADD CONSTRAINT "auth_attempt_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
