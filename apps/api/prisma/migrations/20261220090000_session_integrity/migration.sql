-- Migration A (D-042 / KI-013): session integrity.
-- Adds the immutable absolute-expiry anchor, the rotation timestamp that bounds
-- the 30-second grace, and a unique refresh-token hash. `sessions` was empty at
-- generation time; no backfill is required.

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "absolute_expires_at" TIMESTAMPTZ(6) NOT NULL,
ADD COLUMN     "rotated_at" TIMESTAMPTZ(6);

-- CreateIndex
CREATE UNIQUE INDEX "sessions_refresh_token_hash_key" ON "sessions"("refresh_token_hash");
