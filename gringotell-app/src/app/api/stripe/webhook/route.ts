import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { stripe } from "@/lib/stripe";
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

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const bookingId = session.metadata?.bookingId;

    if (bookingId) {
      const booking = await prisma.booking.update({
        where: { id: bookingId },
        data: {
          paymentStatus: "PAID",
          status: "CONFIRMED",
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
    }
  }

  return jsonSuccess({ received: true });
}
