-- D-046 / D-054: PostgreSQL-backed IP throttling.
-- Only a keyed HMAC of the IPv6 /64 (or IPv4) bucket is stored.

-- CreateTable
CREATE TABLE "ip_rate_limits" (
    "key_hash" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "window_started_at" TIMESTAMPTZ(6) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ip_rate_limits_pkey" PRIMARY KEY ("key_hash","kind")
);

-- CreateIndex
CREATE INDEX "ip_rate_limits_expires_at_idx" ON "ip_rate_limits"("expires_at");
