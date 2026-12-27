-- AlterTable
ALTER TABLE "Booking" ADD COLUMN "specialistAcceptedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "PackageBooking" ADD COLUMN "specialistAcceptedAt" TIMESTAMP(3);

-- Existing confirmed or later bookings already passed specialist acceptance.
UPDATE "Booking"
SET "specialistAcceptedAt" = COALESCE("paidAt", "createdAt")
WHERE "status" <> 'PENDING' AND "specialistAcceptedAt" IS NULL;

UPDATE "PackageBooking"
SET "specialistAcceptedAt" = COALESCE("paidAt", "createdAt")
WHERE "status" <> 'PENDING' AND "specialistAcceptedAt" IS NULL;
