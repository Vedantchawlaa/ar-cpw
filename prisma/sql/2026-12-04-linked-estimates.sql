-- Link showroom estimates (Quotations) to customer/user accounts for order tracking.
BEGIN;

CREATE TABLE IF NOT EXISTS "public"."LinkedEstimate" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "quotationId" TEXT NOT NULL,
  "linkedName" TEXT NOT NULL,
  "linkedPhone" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LinkedEstimate_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LinkedEstimate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "LinkedEstimate_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "public"."Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "LinkedEstimate_userId_quotationId_key" ON "public"."LinkedEstimate"("userId", "quotationId");
CREATE INDEX IF NOT EXISTS "LinkedEstimate_userId_idx" ON "public"."LinkedEstimate"("userId");
CREATE INDEX IF NOT EXISTS "LinkedEstimate_quotationId_idx" ON "public"."LinkedEstimate"("quotationId");

COMMIT;
