-- Fund allocation: each bucket can look at its own period (e.g. Salary 30 days, SIP 90 days).
-- Additive only: existing buckets get '1m' = the selected month, exactly as before.
-- Apply with: npx prisma db execute --file prisma/sql/2026-11-30-fund-bucket-period.sql --schema prisma/schema.prisma
-- Values: '1m' (selected month), '<n>d' (last n days), '<n>m' (last n calendar months), ending with the selected month.
ALTER TABLE "public"."FundBucket" ADD COLUMN IF NOT EXISTS "period" TEXT NOT NULL DEFAULT '1m';
