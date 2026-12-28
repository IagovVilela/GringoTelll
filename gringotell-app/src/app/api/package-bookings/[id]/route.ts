import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { cancelAuthorizedPayment, captureAuthorizedPayment, refundPayment } from "@/lib/payments";
import { trackEvent } from "@/lib/analytics";
import { logAudit } from "@/lib/admin";
import { requireReason } from "@/lib/refunds";
import { ensurePackagePayout } from "@/lib/payouts";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);
  const { id } = await params;
  const body = await request.json();

  const booking = await prisma.packageBooking.findUnique({
    where: { id },
    include: { package: true, steps: true },
  });
  if (!booking) return jsonError("Package booking not found", 404);

  const isSpecialist =
    user.role === "SPECIALIST" && user.specialistProfile?.id === booking.specialistId;
  const isAdmin = user.role === "ADMIN";
  const isClient = booking.clientId === user.id;

  if (body.action === "accept") {
    if (!isSpecialist && !isAdmin) return jsonError("Unauthorized", 401);
    if (booking.status !== "PENDING") return jsonError("Package booking is not pending");
    if (booking.specialistAcceptedAt) return jsonError("Package booking already accepted");
    if (!booking.requestSentAt) {
      return jsonError("Payment or authorization is required before acceptance");
    }
    if (booking.paymentStatus !== "PAID" && booking.paymentStatus !== "AUTHORIZED") {
      return jsonError("Package booking is not paid or authorized");
    }
    if (
      !booking.isDemo &&
      booking.paymentStatus === "AUTHORIZED" &&
      booking.stripePaymentIntentId
    ) {
      await captureAuthorizedPayment(booking.stripePaymentIntentId);
    }
    const updated = await prisma.packageBooking.update({
      where: { id },
      data: {
        status: "CONFIRMED",
        paymentStatus: "PAID",
        paidAt: booking.paidAt ?? new Date(),
        specialistAcceptedAt: new Date(),
      },
    });
    await trackEvent({
      name: "specialist_confirmed",
      entityId: id,
      isDemo: booking.isDemo,
      isTest: booking.isTest,
    });
    return jsonSuccess({ booking: updated, checkoutUrl: null, message: "Accepted." });
  }

  if (body.action === "pay") {
    if (!isClient) return jsonError("Unauthorized", 401);
    return jsonError("Pay from checkout before the specialist is notified", 409);
  }

  if (body.action === "reject") {
    if (!isSpecialist && !isAdmin) return jsonError("Unauthorized", 401);
    if (booking.status !== "PENDING") return jsonError("Package booking is not pending");
    if (!booking.isDemo && booking.stripePaymentIntentId) {
      if (booking.paymentStatus === "PAID") {
        await refundPayment(booking.stripePaymentIntentId);
      } else {
        await cancelAuthorizedPayment(booking.stripePaymentIntentId);
      }
    }
    const updated = await prisma.packageBooking.update({
      where: { id },
      data: {
        status: "CANCELLED",
        paymentStatus: booking.paymentStatus === "PAID" ? "REFUNDED" : "FAILED",
      },
    });
    await logAudit(user.id, "REJECT_BOOKING", "PackageBooking", id, {
      previousStatus: booking.status,
    });
    return jsonSuccess({ booking: updated });
  }

  if (body.action === "complete" && (isSpecialist || isAdmin)) {
    if (booking.status !== "CONFIRMED" && booking.status !== "IN_PROGRESS") {
      return jsonError("Package booking is not active");
    }
    if (booking.paymentStatus !== "PAID") return jsonError("Package booking is not paid");
    const remaining = booking.steps.filter((step) => step.status !== "COMPLETED");
    if (remaining.length > 0) return jsonError("All steps must be completed first");
    const updated = await prisma.packageBooking.update({
      where: { id },
      data: { status: "COMPLETED" },
    });
    await ensurePackagePayout({ packageBookingId: booking.id, immediate: false });
    return jsonSuccess({ booking: updated });
  }

  if (body.action === "cancel-request") {
    if (!isClient && !isAdmin) return jsonError("Unauthorized", 401);
    let reason: string;
    try {
      reason = requireReason(body.reason, "Cancellation reason");
    } catch (error) {
      return jsonError(error instanceof Error ? error.message : "Cancellation reason is required");
    }
    const updated = await prisma.packageBooking.update({
      where: { id },
      data: {
        cancellationRequestedAt: new Date(),
        cancellationReason: reason,
      },
    });
    await logAudit(user.id, "REQUEST_CANCELLATION", "PackageBooking", id, { reason });
    return jsonSuccess({ booking: updated });
  }

  if (body.action === "dispute") {
    if (!isClient && !isSpecialist && !isAdmin) return jsonError("Unauthorized", 401);
    let reason: string;
    try {
      reason = requireReason(body.reason, "Dispute reason");
    } catch (error) {
      return jsonError(error instanceof Error ? error.message : "Dispute reason is required");
    }
    const updated = await prisma.packageBooking.update({
      where: { id },
      data: {
        disputeStatus: "OPEN",
        disputeNotes: reason,
      },
    });
    await prisma.payout.updateMany({
      where: { packageBookingId: id, status: { in: ["PENDING", "PROCESSING"] } },
      data: { heldReason: "Dispute open", status: "PENDING" },
    });
    await logAudit(user.id, "OPEN_DISPUTE", "PackageBooking", id, { reason });
    await trackEvent({ name: "dispute_opened", entityId: id, isDemo: booking.isDemo });
    return jsonSuccess({ booking: updated });
  }

  if (body.action === "confirm-completion") {
    if (!isClient) return jsonError("Unauthorized", 401);
    if (booking.status !== "COMPLETED") return jsonError("Package is not completed");
    const updated = await prisma.packageBooking.update({
      where: { id },
      data: { clientConfirmedCompletionAt: new Date() },
    });
    if (booking.disputeStatus !== "OPEN") {
      await ensurePackagePayout({ packageBookingId: id, immediate: true });
    }
    await logAudit(user.id, "CONFIRM_COMPLETION", "PackageBooking", id, {
      disputeStatus: booking.disputeStatus,
    });
    return jsonSuccess({ booking: updated });
  }

  return jsonError("Unknown action");
}
