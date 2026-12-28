import { NextRequest } from "next/server";
import type { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import {
  captureAuthorizedPayment,
  cancelAuthorizedPayment,
  refundPayment,
} from "@/lib/payments";
import { trackEvent } from "@/lib/analytics";
import { logAudit } from "@/lib/admin";
import { requireReason } from "@/lib/refunds";
import { ensureBookingPayout } from "@/lib/payouts";
import {
  sendBookingConfirmationEmail,
  sendBookingNotificationToSpecialist,
} from "@/lib/email";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);

  const { id } = await params;
  const body = await request.json();
  const action = (body.action as string | undefined) ?? "status";

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      specialist: { include: { user: { select: { name: true, email: true } } } },
      service: true,
      client: { select: { name: true, email: true } },
    },
  });

  if (!booking) return jsonError("Booking not found", 404);

  const isClient = booking.clientId === user.id;
  const isSpecialist =
    user.role === "SPECIALIST" &&
    user.specialistProfile?.id === booking.specialistId;
  const isAdmin = user.role === "ADMIN";

  if (action === "accept") {
    if (!isSpecialist && !isAdmin) return jsonError("Unauthorized", 401);
    if (booking.status !== "PENDING") return jsonError("Booking is not pending");

    if (booking.specialistAcceptedAt) {
      return jsonError("Booking already accepted");
    }
    if (!booking.requestSentAt) {
      return jsonError("Payment or authorization is required before acceptance");
    }
    if (booking.paymentStatus !== "PAID" && booking.paymentStatus !== "AUTHORIZED") {
      return jsonError("Booking is not paid or authorized");
    }

    if (
      !booking.isDemo &&
      booking.paymentStatus === "AUTHORIZED" &&
      booking.stripePaymentIntentId
    ) {
      await captureAuthorizedPayment(booking.stripePaymentIntentId);
    }

    const updated = await prisma.booking.update({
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
    return jsonSuccess({
      booking: updated,
      checkoutUrl: null,
      message: "Accepted.",
    });
  }

  if (action === "reject") {
    if (!isSpecialist && !isAdmin) return jsonError("Unauthorized", 401);
    if (booking.status !== "PENDING") return jsonError("Booking is not pending");
    if (!booking.isDemo && booking.stripePaymentIntentId) {
      if (booking.paymentStatus === "PAID") {
        await refundPayment(booking.stripePaymentIntentId);
      } else {
        await cancelAuthorizedPayment(booking.stripePaymentIntentId);
      }
    }
    const updated = await prisma.booking.update({
      where: { id },
      data: {
        status: "CANCELLED",
        paymentStatus: booking.paymentStatus === "PAID" ? "REFUNDED" : "FAILED",
      },
    });
    await logAudit(user.id, "REJECT_BOOKING", "Booking", id, {
      previousStatus: booking.status,
      nextStatus: "CANCELLED",
    });
    await trackEvent({ name: "booking_cancelled", entityId: id, isDemo: booking.isDemo });
    return jsonSuccess({ booking: updated });
  }

  if (action === "pay") {
    if (!isClient) return jsonError("Unauthorized", 401);
    return jsonError("Pay from checkout before the specialist is notified", 409);
  }

  if (action === "summary") {
    if (!isSpecialist && !isAdmin) return jsonError("Unauthorized", 401);
    if (booking.status !== "IN_PROGRESS" && booking.status !== "COMPLETED") {
      return jsonError("Summary can be saved after the service starts");
    }
    const updated = await prisma.booking.update({
      where: { id },
      data: {
        summaryPt: typeof body.summaryPt === "string" ? body.summaryPt : booking.summaryPt,
        summaryEn: typeof body.summaryEn === "string" ? body.summaryEn : booking.summaryEn,
        pendingPt: typeof body.pendingPt === "string" ? body.pendingPt : booking.pendingPt,
        pendingEn: typeof body.pendingEn === "string" ? body.pendingEn : booking.pendingEn,
      },
    });
    return jsonSuccess({ booking: updated });
  }

  if (action === "cancel-request") {
    if (!isClient && !isAdmin) return jsonError("Unauthorized", 401);
    let reason: string;
    try {
      reason = requireReason(body.reason, "Cancellation reason");
    } catch (error) {
      return jsonError(error instanceof Error ? error.message : "Cancellation reason is required");
    }
    const updated = await prisma.booking.update({
      where: { id },
      data: {
        cancellationRequestedAt: new Date(),
        cancellationReason: reason,
      },
    });
    await logAudit(user.id, "REQUEST_CANCELLATION", "Booking", id, {
      reason,
      previousStatus: booking.status,
    });
    return jsonSuccess({ booking: updated });
  }

  if (action === "dispute") {
    if (!isClient && !isSpecialist && !isAdmin) return jsonError("Unauthorized", 401);
    let reason: string;
    try {
      reason = requireReason(body.reason, "Dispute reason");
    } catch (error) {
      return jsonError(error instanceof Error ? error.message : "Dispute reason is required");
    }
    const updated = await prisma.booking.update({
      where: { id },
      data: {
        disputeStatus: "OPEN",
        disputeNotes: reason,
      },
    });
    await prisma.payout.updateMany({
      where: { bookingId: id, status: { in: ["PENDING", "PROCESSING"] } },
      data: { heldReason: "Dispute open", status: "PENDING" },
    });
    await logAudit(user.id, "OPEN_DISPUTE", "Booking", id, {
      reason,
      previousDisputeStatus: booking.disputeStatus,
    });
    await trackEvent({ name: "dispute_opened", entityId: id, isDemo: booking.isDemo });
    return jsonSuccess({ booking: updated });
  }

  if (action === "confirm-completion") {
    if (!isClient) return jsonError("Unauthorized", 401);
    if (booking.status !== "COMPLETED") return jsonError("Booking is not completed");
    const updated = await prisma.booking.update({
      where: { id },
      data: { clientConfirmedCompletionAt: new Date() },
    });
    if (booking.disputeStatus !== "OPEN") {
      await ensureBookingPayout({ bookingId: id, immediate: true });
    }
    await logAudit(user.id, "CONFIRM_COMPLETION", "Booking", id, {
      disputeStatus: booking.disputeStatus,
    });
    return jsonSuccess({ booking: updated });
  }

  if (action === "capture" && isAdmin && booking.stripePaymentIntentId) {
    if (!booking.specialistAcceptedAt) return jsonError("Specialist has not accepted yet");
    await captureAuthorizedPayment(booking.stripePaymentIntentId);
    const updated = await prisma.booking.update({
      where: { id },
      data: { paymentStatus: "PAID", status: "CONFIRMED", paidAt: new Date() },
    });
    return jsonSuccess({ booking: updated });
  }

  const status = body.status as BookingStatus;
  if (!isSpecialist && !isAdmin) {
    return jsonError("Unauthorized", 401);
  }

  const validTransitions: Record<string, BookingStatus[]> = {
    PENDING: ["CANCELLED"],
    CONFIRMED: ["IN_PROGRESS", "CANCELLED"],
    IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  };

  const allowed = validTransitions[booking.status] ?? [];
  if (!allowed.includes(status)) {
    return jsonError(`Cannot transition from ${booking.status} to ${status}`);
  }

  if (status === "CANCELLED" && !booking.isDemo && booking.stripePaymentIntentId) {
    if (booking.paymentStatus === "PAID") {
      await refundPayment(booking.stripePaymentIntentId);
    } else if (booking.paymentStatus === "AUTHORIZED") {
      await cancelAuthorizedPayment(booking.stripePaymentIntentId);
    }
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: {
      status,
      ...(status === "CANCELLED" &&
      (booking.paymentStatus === "PAID" || booking.paymentStatus === "AUTHORIZED")
        ? { paymentStatus: "REFUNDED" as const }
        : {}),
    },
  });

  if (status === "COMPLETED") {
    await trackEvent({ name: "booking_completed", entityId: id, isDemo: booking.isDemo });
    await ensureBookingPayout({ bookingId: booking.id, immediate: false });
  }

  if (status === "CANCELLED") {
    await logAudit(user.id, "CANCEL_BOOKING", "Booking", id, {
      previousStatus: booking.status,
      nextStatus: "CANCELLED",
    });
    await trackEvent({ name: "booking_cancelled", entityId: id, isDemo: booking.isDemo });
  }

  if (status === "CONFIRMED") {
    await Promise.all([
      sendBookingConfirmationEmail({
        to: booking.client.email,
        clientName: booking.client.name,
        specialistName: booking.specialist.user.name,
        serviceTitle: booking.service.titleEn,
        scheduledAt: booking.scheduledAt,
        totalCents: booking.totalCents,
      }),
      sendBookingNotificationToSpecialist({
        to: booking.specialist.user.email,
        specialistEmail: booking.specialist.user.email,
        clientName: booking.client.name,
        specialistName: booking.specialist.user.name,
        serviceTitle: booking.service.titleEn,
        scheduledAt: booking.scheduledAt,
        totalCents: booking.totalCents,
      }),
    ]).catch(() => {});
  }

  return jsonSuccess({ booking: updated });
}
