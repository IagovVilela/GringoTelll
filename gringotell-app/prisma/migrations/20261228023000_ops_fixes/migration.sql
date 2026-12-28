-- Additive operational fields. Safe to re-run.

ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "summaryPt" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "summaryEn" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "pendingPt" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "pendingEn" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "needsRefundReview" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "PackageBooking" ADD COLUMN IF NOT EXISTS "needsRefundReview" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "Booking_needsRefundReview_idx" ON "Booking"("needsRefundReview");
CREATE INDEX IF NOT EXISTS "PackageBooking_needsRefundReview_idx" ON "PackageBooking"("needsRefundReview");

-- Old rows created before checkout holds stay visible to specialists.
-- New unpaid holds keep requestSentAt null.
UPDATE "Booking"
SET "requestSentAt" = "createdAt"
WHERE "requestSentAt" IS NULL
  AND "status" <> 'HOLDING';

UPDATE "PackageBooking"
SET "requestSentAt" = "createdAt"
WHERE "requestSentAt" IS NULL
  AND "status" <> 'HOLDING';
