-- Additive report link for package bookings. Safe to re-run.
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "packageBookingId" TEXT;

CREATE INDEX IF NOT EXISTS "Report_packageBookingId_idx" ON "Report"("packageBookingId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Report_packageBookingId_fkey'
  ) THEN
    ALTER TABLE "Report"
      ADD CONSTRAINT "Report_packageBookingId_fkey"
      FOREIGN KEY ("packageBookingId") REFERENCES "PackageBooking"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
