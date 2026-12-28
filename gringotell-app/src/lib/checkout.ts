import type { PaymentMethod, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { APP_CONFIG } from "@/lib/config";
import { checkoutIsTest, isDemoMode } from "@/lib/demo";
import { trackEvent } from "@/lib/analytics";
import { isSlotFree } from "@/lib/scheduling";
import { logAudit } from "@/lib/admin";
import {
  sendBookingConfirmationEmail,
  sendBookingNotificationToSpecialist,
} from "@/lib/email";

export async function packageMeetingsAreFree(booking: {
  id: string;
  specialistId: string;
  scheduledAt: Date;
  steps: { scheduledAt: Date | null; packageStep: { durationMin: number; sortOrder: number } }[];
  package: { steps: { durationMin: number; sortOrder: number }[] };
}) {
  const steps = [...booking.steps].sort(
    (a, b) => a.packageStep.sortOrder - b.packageStep.sortOrder,
  );
  const meetings =
    steps.length > 0
      ? steps.map((step, index) => {
          const previous = steps[index - 1];
          const fallbackStart =
            index === 0 || !previous
              ? booking.scheduledAt
              : new Date(
                  (previous.scheduledAt ?? booking.scheduledAt).getTime() +
                    previous.packageStep.durationMin * 60_000,
                );
          return {
            scheduledAt: step.scheduledAt ?? fallbackStart,
            durationMin: step.packageStep.durationMin,
          };
        })
      : [...booking.package.steps]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((step, index, all) => {
            const start = all
              .slice(0, index)
              .reduce(
                (cursor, item) => new Date(cursor.getTime() + item.durationMin * 60_000),
                booking.scheduledAt,
              );
            return { scheduledAt: start, durationMin: step.durationMin };
          });

  for (const meeting of meetings) {
    const free = await isSlotFree({
      specialistId: booking.specialistId,
      scheduledAt: meeting.scheduledAt,
      durationMin: meeting.durationMin,
      ignorePackageBookingId: booking.id,
    });
    if (!free) return false;
  }
  return meetings.length > 0;
}

export function holdExpiresAt(from = new Date()) {
  return new Date(from.getTime() + APP_CONFIG.checkoutHoldMinutes * 60_000);
}

export function isHoldActive(booking: {
  status: string;
  holdExpiresAt: Date | null;
  paymentStatus: string;
}) {
  return (
    booking.status === "HOLDING" &&
    booking.paymentStatus === "PENDING" &&
    Boolean(booking.holdExpiresAt && booking.holdExpiresAt > new Date())
  );
}

function receiptFor(id: string, method: PaymentMethod) {
  return `rcpt_${method.toLowerCase()}_${id.slice(-8)}_${Date.now()}`;
}

function canAcceptLatePayment(booking: {
  status: string;
  requestSentAt: Date | null;
  paymentStatus: string;
  specialistAcceptedAt: Date | null;
}) {
  if (booking.requestSentAt || booking.specialistAcceptedAt) return false;
  if (booking.status === "HOLDING") return true;
  return (
    booking.status === "CANCELLED" &&
    (booking.paymentStatus === "PENDING" || booking.paymentStatus === "FAILED")
  );
}

async function auditRefundReview(entityType: string, entityId: string, details: Record<string, unknown>) {
  const admin = await prisma.user.findFirst({
    where: { role: "ADMIN", isActive: true },
    select: { id: true },
  });
  if (!admin) return;
  await logAudit(admin.id, "PAYMENT_NEEDS_REFUND_REVIEW", entityType, entityId, details);
}

export async function recordPaymentWithoutLosingFunds(input: {
  kind: "booking" | "package";
  id: string;
  method: PaymentMethod;
  paymentStatus: Extract<PaymentStatus, "AUTHORIZED" | "PAID">;
  paymentIntentId?: string | null;
}) {
  const now = new Date();
  if (input.kind === "booking") {
    const booking = await prisma.booking.update({
      where: { id: input.id },
      data: {
        paymentStatus: input.paymentStatus,
        paymentMethod: input.method,
        authorizedAt: input.paymentStatus === "AUTHORIZED" ? now : undefined,
        paidAt: input.paymentStatus === "PAID" ? now : undefined,
        stripePaymentIntentId: input.paymentIntentId ?? undefined,
        needsRefundReview: true,
        status: "CANCELLED",
      },
    });
    await auditRefundReview("Booking", booking.id, {
      reason: "Payment recorded after webhook error",
      paymentStatus: input.paymentStatus,
    });
    return booking;
  }

  const booking = await prisma.packageBooking.update({
    where: { id: input.id },
    data: {
      paymentStatus: input.paymentStatus,
      paymentMethod: input.method,
      authorizedAt: input.paymentStatus === "AUTHORIZED" ? now : undefined,
      paidAt: input.paymentStatus === "PAID" ? now : undefined,
      stripePaymentIntentId: input.paymentIntentId ?? undefined,
      needsRefundReview: true,
      status: "CANCELLED",
    },
  });
  await auditRefundReview("PackageBooking", booking.id, {
    reason: "Payment recorded after webhook error",
    paymentStatus: input.paymentStatus,
  });
  return booking;
}

export async function confirmBookingPayment(input: {
  kind: "booking" | "package";
  id: string;
  method: PaymentMethod;
  paymentStatus: Extract<PaymentStatus, "AUTHORIZED" | "PAID">;
  paymentIntentId?: string | null;
  demo?: boolean;
}) {
  const now = new Date();
  const isDemo = Boolean(input.demo) || isDemoMode();
  const isTest = checkoutIsTest() || isDemo;
  const receiptRef = receiptFor(input.id, input.method);

  if (input.kind === "booking") {
    const existing = await prisma.booking.findUnique({
      where: { id: input.id },
      include: {
        service: true,
        client: { select: { name: true, email: true } },
        specialist: { include: { user: { select: { name: true, email: true } } } },
      },
    });
    if (!existing) throw new Error("Booking not found");
    if (existing.requestSentAt) return existing;
    if (!canAcceptLatePayment(existing) && existing.status !== "HOLDING") {
      throw new Error("Booking is not awaiting payment");
    }
    if (!canAcceptLatePayment(existing)) {
      throw new Error("Booking is not awaiting payment");
    }

    const slotFree = await isSlotFree({
      specialistId: existing.specialistId,
      scheduledAt: existing.scheduledAt,
      durationMin: existing.service.durationMin,
      ignoreBookingId: existing.id,
    });

    if (!slotFree) {
      const booking = await prisma.booking.update({
        where: { id: input.id },
        data: {
          status: "CANCELLED",
          paymentStatus: input.paymentStatus,
          paymentMethod: input.method,
          authorizedAt: input.paymentStatus === "AUTHORIZED" ? now : existing.authorizedAt,
          paidAt: input.paymentStatus === "PAID" ? now : existing.paidAt,
          stripePaymentIntentId: input.paymentIntentId ?? existing.stripePaymentIntentId,
          holdExpiresAt: null,
          receiptRef,
          isDemo,
          isTest,
          needsRefundReview: true,
        },
        include: {
          service: true,
          client: { select: { name: true, email: true } },
          specialist: { include: { user: { select: { name: true, email: true } } } },
        },
      });
      await auditRefundReview("Booking", booking.id, {
        reason: "Payment arrived after hold expiry and the slot is no longer free",
        paymentStatus: input.paymentStatus,
      });
      return booking;
    }

    const booking = await prisma.booking.update({
      where: { id: input.id },
      data: {
        status: "PENDING",
        paymentStatus: input.paymentStatus,
        paymentMethod: input.method,
        authorizedAt: input.paymentStatus === "AUTHORIZED" ? now : existing.authorizedAt,
        paidAt: input.paymentStatus === "PAID" ? now : existing.paidAt,
        stripePaymentIntentId: input.paymentIntentId ?? existing.stripePaymentIntentId,
        requestSentAt: now,
        holdExpiresAt: null,
        receiptRef,
        isDemo,
        isTest,
        needsRefundReview: false,
      },
      include: {
        service: true,
        client: { select: { name: true, email: true } },
        specialist: { include: { user: { select: { name: true, email: true } } } },
      },
    });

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

    await trackEvent({
      name: "booking_paid",
      entityId: booking.id,
      isDemo,
      isTest,
    });
    return booking;
  }

  const existing = await prisma.packageBooking.findUnique({
    where: { id: input.id },
    include: {
      package: { include: { steps: true } },
      steps: { include: { packageStep: true } },
      client: { select: { name: true, email: true } },
      specialist: { include: { user: { select: { name: true, email: true } } } },
    },
  });
  if (!existing) throw new Error("Package booking not found");
  if (existing.requestSentAt) return existing;
  if (!canAcceptLatePayment(existing)) {
    throw new Error("Package booking is not awaiting payment");
  }

  const slotFree = await packageMeetingsAreFree(existing);

  if (!slotFree) {
    const booking = await prisma.packageBooking.update({
      where: { id: input.id },
      data: {
        status: "CANCELLED",
        paymentStatus: input.paymentStatus,
        paymentMethod: input.method,
        authorizedAt: input.paymentStatus === "AUTHORIZED" ? now : existing.authorizedAt,
        paidAt: input.paymentStatus === "PAID" ? now : existing.paidAt,
        stripePaymentIntentId: input.paymentIntentId ?? existing.stripePaymentIntentId,
        holdExpiresAt: null,
        receiptRef,
        isDemo,
        isTest,
        needsRefundReview: true,
      },
      include: {
        package: true,
        client: { select: { name: true, email: true } },
        specialist: { include: { user: { select: { name: true, email: true } } } },
      },
    });
    await auditRefundReview("PackageBooking", booking.id, {
      reason: "Payment arrived after hold expiry and the slot is no longer free",
      paymentStatus: input.paymentStatus,
    });
    return booking;
  }

  const booking = await prisma.packageBooking.update({
    where: { id: input.id },
    data: {
      status: "PENDING",
      paymentStatus: input.paymentStatus,
      paymentMethod: input.method,
      authorizedAt: input.paymentStatus === "AUTHORIZED" ? now : existing.authorizedAt,
      paidAt: input.paymentStatus === "PAID" ? now : existing.paidAt,
      stripePaymentIntentId: input.paymentIntentId ?? existing.stripePaymentIntentId,
      requestSentAt: now,
      holdExpiresAt: null,
      receiptRef,
      isDemo,
      isTest,
      needsRefundReview: false,
    },
    include: {
      package: true,
      client: { select: { name: true, email: true } },
      specialist: { include: { user: { select: { name: true, email: true } } } },
    },
  });

  await Promise.all([
    sendBookingConfirmationEmail({
      to: booking.client.email,
      clientName: booking.client.name,
      specialistName: booking.specialist.user.name,
      serviceTitle: booking.package.titleEn,
      scheduledAt: booking.scheduledAt,
      totalCents: booking.totalCents,
    }),
    sendBookingNotificationToSpecialist({
      to: booking.specialist.user.email,
      specialistEmail: booking.specialist.user.email,
      clientName: booking.client.name,
      specialistName: booking.specialist.user.name,
      serviceTitle: booking.package.titleEn,
      scheduledAt: booking.scheduledAt,
      totalCents: booking.totalCents,
    }),
  ]).catch(() => {});

  await trackEvent({
    name: "booking_paid",
    entityId: booking.id,
    isDemo,
    isTest,
  });
  return booking;
}
