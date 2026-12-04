-- HR Portal: staff onboarding, offboarding/termination, checklists, and audit log.
-- Apply with: npx prisma db execute --file prisma/sql/2026-12-03-hr-portal.sql --schema prisma/schema.prisma
BEGIN;

ALTER TABLE "public"."Staff"
  ADD COLUMN IF NOT EXISTS "employeeCode" TEXT,
  ADD COLUMN IF NOT EXISTS "email" TEXT,
  ADD COLUMN IF NOT EXISTS "department" TEXT,
  ADD COLUMN IF NOT EXISTS "employmentType" TEXT NOT NULL DEFAULT 'FULL_TIME',
  ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "onboardedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "address" TEXT,
  ADD COLUMN IF NOT EXISTS "emergencyContactName" TEXT,
  ADD COLUMN IF NOT EXISTS "emergencyContactPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "idProofType" TEXT,
  ADD COLUMN IF NOT EXISTS "idProofNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "bankAccountName" TEXT,
  ADD COLUMN IF NOT EXISTS "bankAccountNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "bankIfsc" TEXT,
  ADD COLUMN IF NOT EXISTS "notes" TEXT,
  ADD COLUMN IF NOT EXISTS "terminatedAt" DATE,
  ADD COLUMN IF NOT EXISTS "terminationType" TEXT,
  ADD COLUMN IF NOT EXISTS "terminationReason" TEXT,
  ADD COLUMN IF NOT EXISTS "exitNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "finalSettlementAmount" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "finalSettlementPaid" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "rehireEligible" BOOLEAN NOT NULL DEFAULT true;

-- Backfill existing staff status from active flag
UPDATE "public"."Staff"
SET "status" = CASE WHEN "active" THEN 'ACTIVE' ELSE 'TERMINATED' END
WHERE "status" IS NULL OR ("active" = false AND "status" = 'ACTIVE');

-- Assign employee codes to existing staff who do not have one yet
WITH missing AS (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "joinedAt", "createdAt", "id") AS n
  FROM "public"."Staff"
  WHERE "employeeCode" IS NULL
),
base AS (
  SELECT COALESCE(MAX(CAST(SUBSTRING("employeeCode" FROM 'EMP-([0-9]+)$') AS INTEGER)), 0) AS max_num
  FROM "public"."Staff"
  WHERE "employeeCode" ~ '^EMP-[0-9]+$'
)
UPDATE "public"."Staff" s
SET "employeeCode" = 'EMP-' || LPAD((base.max_num + missing.n)::TEXT, 3, '0')
FROM missing, base
WHERE s."id" = missing."id";

CREATE UNIQUE INDEX IF NOT EXISTS "Staff_employeeCode_key" ON "public"."Staff"("employeeCode");
CREATE INDEX IF NOT EXISTS "Staff_status_idx" ON "public"."Staff"("status");

DO $$ BEGIN
  ALTER TABLE "public"."Staff" ADD CONSTRAINT "Staff_status_check"
    CHECK ("status" IN ('ONBOARDING', 'ACTIVE', 'NOTICE_PERIOD', 'TERMINATED'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "public"."Staff" ADD CONSTRAINT "Staff_employmentType_check"
    CHECK ("employmentType" IN ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "public"."HrChecklistItem" (
  "id" TEXT NOT NULL,
  "staffId" TEXT NOT NULL,
  "phase" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "completed" BOOLEAN NOT NULL DEFAULT false,
  "completedAt" TIMESTAMP(3),
  "completedBy" TEXT,
  "notes" TEXT,
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HrChecklistItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HrChecklistItem_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "public"."Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "HrChecklistItem_staffId_phase_idx" ON "public"."HrChecklistItem"("staffId", "phase");

CREATE TABLE IF NOT EXISTS "public"."HrAuditLog" (
  "id" TEXT NOT NULL,
  "staffId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "details" JSONB,
  "actorId" TEXT,
  "actorName" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HrAuditLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HrAuditLog_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "public"."Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "HrAuditLog_staffId_createdAt_idx" ON "public"."HrAuditLog"("staffId", "createdAt");

COMMIT;
