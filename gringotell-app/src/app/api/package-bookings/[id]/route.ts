import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { isDemoMode } from "@/lib/demo";
import { cancelAuthorizedPayment, refundPayment, startCheckout } from "@/lib/payments";
import { isStripeConfigured } from "@/lib/stripe";
import { trackEvent } from "@/lib/analytics";
import { APP_CONFIG } from "@/lib/config";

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
    if (booking.isDemo || isDemoMode()) {
      const updated = await prisma.packageBooking.update({
        where: { id },
        data: {
          status: "CONFIRMED",
          paymentStatus: "PAID",
          paidAt: new Date(),
          isDemo: true,
          specialistAcceptedAt: new Date(),
        },
      });
      await trackEvent({ name: "booking_paid", entityId: id, isDemo: true });
      return jsonSuccess({ booking: updated, checkoutUrl: null });
    }
    if (!isStripeConfigured()) return jsonError("Payments are not configured", 503);
    const updated = await prisma.packageBooking.update({
      where: { id },
      data: { specialistAcceptedAt: new Date() },
    });
    return jsonSuccess({
      booking: updated,
      checkoutUrl: null,
      message: "Accepted. The client can now pay in BRL.",
    });
  }

  if (body.action === "pay") {
    if (!isClient) return jsonError("Unauthorized", 401);
    if (booking.status !== "PENDING") return jsonError("Package booking is not awaiting payment");
    if (!booking.specialistAcceptedAt) return jsonError("Specialist has not accepted yet");
    if (booking.isDemo) return jsonError("Demo bookings do not use checkout");
    if (!isStripeConfigured()) return jsonError("Payments are not configured", 503);
    const checkoutUrl = await startCheckout({
      kind: "package",
      id,
      title: booking.package.titleEn,
      amountCents: booking.totalCents,
      successPath: "/bookings?success=true",
      cancelPath: "/bookings",
    });
    return jsonSuccess({ checkoutUrl });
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
    if (!booking.isDemo && booking.paymentStatus === "PAID") {
      const holdMs = APP_CONFIG.payoutHoldHours * 60 * 60_000;
      await prisma.payout.create({
        data: {
          specialistId: booking.specialistId,
          packageBookingId: booking.id,
          amountCents: booking.totalCents - booking.platformFeeCents,
          status: "PENDING",
          eligibleAt: new Date(Date.now() + holdMs),
          heldReason: booking.disputeStatus === "OPEN" ? "Dispute open" : null,
        },
      }).catch(() => {});
    }
    return jsonSuccess({ booking: updated });
  }

  if (body.action === "cancel-request") {
    if (!isClient && !isAdmin) return jsonError("Unauthorized", 401);
    const updated = await prisma.packageBooking.update({
      where: { id },
      data: {
        cancellationRequestedAt: new Date(),
        cancellationReason: typeof body.reason === "string" ? body.reason : null,
      },
    });
    return jsonSuccess({ booking: updated });
  }

  if (body.action === "dispute") {
    if (!isClient && !isSpecialist && !isAdmin) return jsonError("Unauthorized", 401);
    const updated = await prisma.packageBooking.update({
      where: { id },
      data: {
        disputeStatus: "OPEN",
        disputeNotes: typeof body.reason === "string" ? body.reason : booking.disputeNotes,
      },
    });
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
    return jsonSuccess({ booking: updated });
  }

  return jsonError("Unknown action");
}
