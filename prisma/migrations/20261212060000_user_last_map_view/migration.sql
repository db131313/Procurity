-- Persist last map areas + camera on the user record (cross-device).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lastMapView" JSONB;
