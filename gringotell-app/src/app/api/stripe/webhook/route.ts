import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { stripe } from "@/lib/stripe";
import { cancelAuthorizedPayment, captureAuthorizedPayment } from "@/lib/payments";
import { trackEvent } from "@/lib/analytics";
import {
  sendBookingConfirmationEmail,
  sendBookingNotificationToSpecialist,
} from "@/lib/email";
import Stripe from "stripe";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    return jsonError("Stripe not configured", 503);
  }

  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return jsonError("Missing signature", 400);
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return jsonError("Invalid signature", 400);
  }

  const already = await prisma.stripeEvent.findUnique({ where: { id: event.id } });
  if (already) {
    return jsonSuccess({ received: true, duplicate: true });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id;

    if (session.metadata?.bookingId) {
      const existing = await prisma.booking.findUnique({
        where: { id: session.metadata.bookingId },
      });
      if (!existing?.specialistAcceptedAt) {
        if (paymentIntentId) await cancelAuthorizedPayment(paymentIntentId);
        await prisma.stripeEvent.create({
          data: { id: event.id, type: event.type },
        });
        return jsonError("Booking was not accepted", 409);
      }
      await prisma.booking.update({
        where: { id: session.metadata.bookingId },
        data: {
          paymentStatus: "AUTHORIZED",
          authorizedAt: new Date(),
          stripePaymentIntentId: paymentIntentId,
        },
      });
      if (paymentIntentId) {
        await captureAuthorizedPayment(paymentIntentId);
      }
      const booking = await prisma.booking.update({
        where: { id: session.metadata.bookingId },
        data: {
          paymentStatus: "PAID",
          status: "CONFIRMED",
          paidAt: new Date(),
        },
        include: {
          service: true,
          client: { select: { name: true, email: true } },
          specialist: {
            include: { user: { select: { name: true, email: true } } },
          },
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
        isDemo: booking.isDemo,
      });
    }

    if (session.metadata?.packageBookingId) {
      const existingPackage = await prisma.packageBooking.findUnique({
        where: { id: session.metadata.packageBookingId },
      });
      if (!existingPackage?.specialistAcceptedAt) {
        if (paymentIntentId) await cancelAuthorizedPayment(paymentIntentId);
        await prisma.stripeEvent.create({
          data: { id: event.id, type: event.type },
        });
        return jsonError("Package booking was not accepted", 409);
      }
      await prisma.packageBooking.update({
        where: { id: session.metadata.packageBookingId },
        data: {
          paymentStatus: "AUTHORIZED",
          authorizedAt: new Date(),
          stripePaymentIntentId: paymentIntentId,
        },
      });
      if (paymentIntentId) {
        await captureAuthorizedPayment(paymentIntentId);
      }
      await prisma.packageBooking.update({
        where: { id: session.metadata.packageBookingId },
        data: {
          paymentStatus: "PAID",
          status: "CONFIRMED",
          paidAt: new Date(),
        },
      });
      await trackEvent({
        name: "booking_paid",
        entityId: session.metadata.packageBookingId,
        isDemo: existingPackage.isDemo,
      });
    }
  }

  await prisma.stripeEvent.create({
    data: { id: event.id, type: event.type },
  });

  return jsonSuccess({ received: true });
}
