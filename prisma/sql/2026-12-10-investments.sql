-- Investments portal: holdings (jewellery, land, SIP, FD...) and their entries.
-- Additive only: two new tables, nothing existing changes.
-- Apply with: npx prisma db execute --file prisma/sql/2026-12-10-investments.sql --schema prisma/schema.prisma
BEGIN;

CREATE TABLE IF NOT EXISTS "public"."Investment" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'OTHER',
  "recurring" BOOLEAN NOT NULL DEFAULT false,
  "instalment" DOUBLE PRECISION,
  "intervalMonths" INTEGER NOT NULL DEFAULT 1,
  "dueDay" INTEGER,
  "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endDate" TIMESTAMP(3),
  "targetAmount" DOUBLE PRECISION,
  "currentValue" DOUBLE PRECISION,
  "valuedAt" TIMESTAMP(3),
  "interestRate" DOUBLE PRECISION,
  "maturityDate" TIMESTAMP(3),
  "reference" TEXT,
  "notes" TEXT,
  "closed" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Investment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Investment_closed_idx" ON "public"."Investment"("closed");

CREATE TABLE IF NOT EXISTS "public"."InvestmentEntry" (
  "id" TEXT NOT NULL,
  "investmentId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "date" TIMESTAMP(3) NOT NULL,
  "amount" DOUBLE PRECISION NOT NULL,
  "title" TEXT,
  "quantity" DOUBLE PRECISION,
  "unit" TEXT,
  "note" TEXT,
  "periodYear" INTEGER,
  "periodMonth" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InvestmentEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "InvestmentEntry_investmentId_fkey" FOREIGN KEY ("investmentId") REFERENCES "public"."Investment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "InvestmentEntry_investmentId_periodYear_periodMonth_key" ON "public"."InvestmentEntry"("investmentId", "periodYear", "periodMonth");
CREATE INDEX IF NOT EXISTS "InvestmentEntry_investmentId_date_idx" ON "public"."InvestmentEntry"("investmentId", "date");

COMMIT;
