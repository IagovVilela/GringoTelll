import { NextRequest } from "next/server";
import type { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { isDemoMode } from "@/lib/demo";
import {
  startCheckout,
  captureAuthorizedPayment,
  cancelAuthorizedPayment,
  refundPayment,
} from "@/lib/payments";
import { isStripeConfigured } from "@/lib/stripe";
import { trackEvent } from "@/lib/analytics";
import { APP_CONFIG } from "@/lib/config";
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

    if (booking.isDemo || isDemoMode()) {
      const updated = await prisma.booking.update({
        where: { id },
        data: {
          status: "CONFIRMED",
          paymentStatus: "PAID",
          paidAt: new Date(),
          isDemo: true,
          specialistAcceptedAt: new Date(),
        },
      });
      await trackEvent({
        name: "specialist_confirmed",
        entityId: id,
        isDemo: true,
      });
      await trackEvent({ name: "booking_paid", entityId: id, isDemo: true });
      return jsonSuccess({ booking: updated, checkoutUrl: null });
    }

    if (!isStripeConfigured()) {
      return jsonError("Payments are not configured", 503);
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: { specialistAcceptedAt: new Date() },
    });

    await trackEvent({ name: "specialist_confirmed", entityId: id });
    return jsonSuccess({
      booking: updated,
      checkoutUrl: null,
      message: "Accepted. The client can now pay in BRL.",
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
    await trackEvent({ name: "booking_cancelled", entityId: id, isDemo: booking.isDemo });
    return jsonSuccess({ booking: updated });
  }

  if (action === "pay") {
    if (!isClient) return jsonError("Unauthorized", 401);
    if (booking.status !== "PENDING") return jsonError("Booking is not awaiting payment");
    if (!booking.specialistAcceptedAt) return jsonError("Specialist has not accepted yet");
    if (booking.isDemo) return jsonError("Demo bookings do not use checkout");
    if (!isStripeConfigured()) return jsonError("Payments are not configured", 503);
    const checkoutUrl = await startCheckout({
      kind: "booking",
      id: booking.id,
      title: booking.service.titleEn,
      amountCents: booking.totalCents,
      successPath: `/bookings?success=true&booking=${booking.id}`,
      cancelPath: `/bookings`,
    });
    return jsonSuccess({ checkoutUrl });
  }

  if (action === "cancel-request") {
    if (!isClient && !isAdmin) return jsonError("Unauthorized", 401);
    const updated = await prisma.booking.update({
      where: { id },
      data: {
        cancellationRequestedAt: new Date(),
        cancellationReason: typeof body.reason === "string" ? body.reason : null,
      },
    });
    return jsonSuccess({ booking: updated });
  }

  if (action === "dispute") {
    if (!isClient && !isSpecialist && !isAdmin) return jsonError("Unauthorized", 401);
    const updated = await prisma.booking.update({
      where: { id },
      data: {
        disputeStatus: "OPEN",
        disputeNotes: typeof body.reason === "string" ? body.reason : booking.disputeNotes,
      },
    });
    await prisma.payout.updateMany({
      where: { bookingId: id, status: { in: ["PENDING", "PROCESSING"] } },
      data: { heldReason: "Dispute open", status: "PENDING" },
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
    if (!booking.isDemo && booking.paymentStatus === "PAID") {
      const holdMs = APP_CONFIG.payoutHoldHours * 60 * 60_000;
      await prisma.payout.create({
        data: {
          specialistId: booking.specialistId,
          bookingId: booking.id,
          amountCents: booking.totalCents - booking.platformFeeCents,
          status: "PENDING",
          eligibleAt: new Date(Date.now() + holdMs),
          heldReason: booking.disputeStatus === "OPEN" ? "Dispute open" : null,
        },
      }).catch(() => {});
    }
  }

  if (status === "CANCELLED") {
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
