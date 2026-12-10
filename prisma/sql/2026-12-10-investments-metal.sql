-- Investments: live gold/silver worth for jewellery. Additive only.
-- Apply with: npx prisma db execute --file prisma/sql/2026-12-10-investments-metal.sql --schema prisma/schema.prisma
ALTER TABLE "public"."Investment" ADD COLUMN IF NOT EXISTS "metal" TEXT;
ALTER TABLE "public"."Investment" ADD COLUMN IF NOT EXISTS "purity" DOUBLE PRECISION;
ALTER TABLE "public"."Investment" ADD COLUMN IF NOT EXISTS "weightGrams" DOUBLE PRECISION;
