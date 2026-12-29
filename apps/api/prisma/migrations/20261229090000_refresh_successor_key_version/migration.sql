ALTER TABLE "sessions"
  ADD COLUMN "refresh_derivation_key_version" INTEGER,
  ADD CONSTRAINT "sessions_refresh_derivation_key_version_positive"
    CHECK ("refresh_derivation_key_version" > 0);
