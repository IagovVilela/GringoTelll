import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import { refundPayment } from "@/lib/payments";

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const bookingId = body.bookingId ?? body.packageBookingId;
  if (!bookingId) return jsonError("bookingId required");

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) {
    const packageBooking = await prisma.packageBooking.findUnique({ where: { id: bookingId } });
    if (!packageBooking) return jsonError("Booking not found", 404);
    if (!packageBooking.isDemo && packageBooking.stripePaymentIntentId) {
      await refundPayment(packageBooking.stripePaymentIntentId);
    }
    const updatedPackage = await prisma.packageBooking.update({
      where: { id: packageBooking.id },
      data: { status: "CANCELLED", paymentStatus: "REFUNDED" },
    });
    await prisma.payout.updateMany({
      where: { packageBookingId: packageBooking.id, status: { not: "PAID" } },
      data: { status: "FAILED", heldReason: "Refunded" },
    });
    await logAudit(admin.id, "REFUND_PACKAGE_BOOKING", "PackageBooking", packageBooking.id, {
      demo: packageBooking.isDemo,
    });
    return jsonSuccess({ booking: updatedPackage });
  }

  if (!booking.isDemo && booking.stripePaymentIntentId) {
    await refundPayment(booking.stripePaymentIntentId);
  }

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: "CANCELLED",
      paymentStatus: "REFUNDED",
    },
  });

  await prisma.payout.updateMany({
    where: { bookingId: booking.id, status: { not: "PAID" } },
    data: { status: "FAILED", heldReason: "Refunded" },
  });

  await logAudit(admin.id, "REFUND_BOOKING", "Booking", booking.id, {
    demo: booking.isDemo,
  });

  return jsonSuccess({ booking: updated });
}
