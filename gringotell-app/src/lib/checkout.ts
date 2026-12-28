import type { PaymentMethod, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { APP_CONFIG } from "@/lib/config";
import { checkoutIsTest, isDemoMode } from "@/lib/demo";
import { trackEvent } from "@/lib/analytics";
import {
  sendBookingConfirmationEmail,
  sendBookingNotificationToSpecialist,
} from "@/lib/email";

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
    if (existing.status !== "HOLDING") throw new Error("Booking is not awaiting payment");
    if (existing.holdExpiresAt && existing.holdExpiresAt <= now) {
      throw new Error("Checkout hold expired");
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
      package: true,
      client: { select: { name: true, email: true } },
      specialist: { include: { user: { select: { name: true, email: true } } } },
    },
  });
  if (!existing) throw new Error("Package booking not found");
  if (existing.requestSentAt) return existing;
  if (existing.status !== "HOLDING") throw new Error("Package booking is not awaiting payment");
  if (existing.holdExpiresAt && existing.holdExpiresAt <= now) {
    throw new Error("Checkout hold expired");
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
