-- Additive checkout, verification and unpublished-policy fields.
-- Existing bookings stay visible to specialists via requestSentAt backfill.

ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'HOLDING';

DO $$ BEGIN
  CREATE TYPE "PaymentMethod" AS ENUM ('CARD', 'PIX', 'DEMO_CARD', 'DEMO_PIX');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "canCheckoutTest" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "SpecialistProfile" ADD COLUMN IF NOT EXISTS "idVerifiedAt" TIMESTAMP(3);
ALTER TABLE "SpecialistProfile" ADD COLUMN IF NOT EXISTS "videoVerifiedAt" TIMESTAMP(3);

ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "isTest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "paymentMethod" "PaymentMethod";
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "holdExpiresAt" TIMESTAMP(3);
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "requestSentAt" TIMESTAMP(3);
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "receiptRef" TEXT;

ALTER TABLE "PackageBooking" ADD COLUMN IF NOT EXISTS "isTest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PackageBooking" ADD COLUMN IF NOT EXISTS "paymentMethod" "PaymentMethod";
ALTER TABLE "PackageBooking" ADD COLUMN IF NOT EXISTS "holdExpiresAt" TIMESTAMP(3);
ALTER TABLE "PackageBooking" ADD COLUMN IF NOT EXISTS "requestSentAt" TIMESTAMP(3);
ALTER TABLE "PackageBooking" ADD COLUMN IF NOT EXISTS "receiptRef" TEXT;

ALTER TABLE "AnalyticsEvent" ADD COLUMN IF NOT EXISTS "isTest" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "CancellationPolicy" ADD COLUMN IF NOT EXISTS "specialistCancelFullRefund" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "CancellationPolicy" ADD COLUMN IF NOT EXISTS "clientNoShowRefundPct" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "CancellationPolicy" ADD COLUMN IF NOT EXISTS "freeRescheduleHours" INTEGER;
ALTER TABLE "CancellationPolicy" ADD COLUMN IF NOT EXISTS "packageUnusedProportional" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "CancellationPolicy" ADD COLUMN IF NOT EXISTS "cdcWithdrawalDays" INTEGER NOT NULL DEFAULT 7;

UPDATE "Booking" SET "requestSentAt" = "createdAt" WHERE "requestSentAt" IS NULL;
UPDATE "PackageBooking" SET "requestSentAt" = "createdAt" WHERE "requestSentAt" IS NULL;

CREATE INDEX IF NOT EXISTS "User_isDemo_idx" ON "User"("isDemo");
CREATE INDEX IF NOT EXISTS "User_isActive_idx" ON "User"("isActive");
CREATE INDEX IF NOT EXISTS "Booking_isTest_idx" ON "Booking"("isTest");
CREATE INDEX IF NOT EXISTS "Booking_holdExpiresAt_idx" ON "Booking"("holdExpiresAt");
CREATE INDEX IF NOT EXISTS "Booking_requestSentAt_idx" ON "Booking"("requestSentAt");
CREATE INDEX IF NOT EXISTS "PackageBooking_isTest_idx" ON "PackageBooking"("isTest");
CREATE INDEX IF NOT EXISTS "PackageBooking_holdExpiresAt_idx" ON "PackageBooking"("holdExpiresAt");
CREATE INDEX IF NOT EXISTS "PackageBooking_requestSentAt_idx" ON "PackageBooking"("requestSentAt");
CREATE INDEX IF NOT EXISTS "AnalyticsEvent_isTest_idx" ON "AnalyticsEvent"("isTest");
