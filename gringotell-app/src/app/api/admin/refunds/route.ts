import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import { refundPayment } from "@/lib/payments";
import { refundBlockReason } from "@/lib/refunds";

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
    const blocked = refundBlockReason(packageBooking.paymentStatus);
    if (blocked) return jsonError(blocked, packageBooking.paymentStatus === "REFUNDED" ? 409 : 400);
    if (!packageBooking.isDemo && packageBooking.stripePaymentIntentId) {
      await refundPayment(packageBooking.stripePaymentIntentId);
    }
    const updatedPackage = await prisma.packageBooking.update({
      where: { id: packageBooking.id },
      data: { status: "CANCELLED", paymentStatus: "REFUNDED", needsRefundReview: false },
    });
    await prisma.payout.updateMany({
      where: { packageBookingId: packageBooking.id, status: { not: "PAID" } },
      data: { status: "FAILED", heldReason: "Refunded" },
    });
    await logAudit(admin.id, "REFUND_PACKAGE_BOOKING", "PackageBooking", packageBooking.id, {
      demo: packageBooking.isDemo,
      previousPaymentStatus: packageBooking.paymentStatus,
      amountCents: packageBooking.totalCents,
    });
    return jsonSuccess({ booking: updatedPackage });
  }

  const blocked = refundBlockReason(booking.paymentStatus);
  if (blocked) return jsonError(blocked, booking.paymentStatus === "REFUNDED" ? 409 : 400);

  if (!booking.isDemo && booking.stripePaymentIntentId) {
    await refundPayment(booking.stripePaymentIntentId);
  }

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: "CANCELLED",
      paymentStatus: "REFUNDED",
      needsRefundReview: false,
    },
  });

  await prisma.payout.updateMany({
    where: { bookingId: booking.id, status: { not: "PAID" } },
    data: { status: "FAILED", heldReason: "Refunded" },
  });

  await logAudit(admin.id, "REFUND_BOOKING", "Booking", booking.id, {
    demo: booking.isDemo,
    previousPaymentStatus: booking.paymentStatus,
    amountCents: booking.totalCents,
  });

  return jsonSuccess({ booking: updated });
}
