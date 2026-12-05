-- Order progress tracking (Track/Curtain/Blind readiness, photos, fitting date, ETA, installation photos).
BEGIN;

ALTER TABLE "public"."Quotation"
  ADD COLUMN IF NOT EXISTS "orderProgress" JSONB;

COMMIT;
