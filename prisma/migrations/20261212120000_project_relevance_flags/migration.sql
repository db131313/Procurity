-- AlterTable
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "isRelevant" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "workClass" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Project_isRelevant_idx" ON "Project"("isRelevant");
CREATE INDEX IF NOT EXISTS "Project_city_isCommercial_isRelevant_idx" ON "Project"("city", "isCommercial", "isRelevant");
