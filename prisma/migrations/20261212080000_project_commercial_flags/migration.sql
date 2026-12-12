-- Persist commercial gate on Project so every read can filter without re-classifying.
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "isCommercial" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "useClass" TEXT;

CREATE INDEX IF NOT EXISTS "Project_isCommercial_idx" ON "Project"("isCommercial");
CREATE INDEX IF NOT EXISTS "Project_city_isCommercial_idx" ON "Project"("city", "isCommercial");
