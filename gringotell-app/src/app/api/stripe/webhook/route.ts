import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { stripe } from "@/lib/stripe";
import { confirmBookingPayment, recordPaymentWithoutLosingFunds } from "@/lib/checkout";
import { expireCheckoutHolds } from "@/lib/scheduling";
import Stripe from "stripe";

export const dynamic = "force-dynamic";

async function paymentIntentState(paymentIntentId: string | undefined) {
  if (!stripe || !paymentIntentId) return null;
  return stripe.paymentIntents.retrieve(paymentIntentId);
}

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

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id;
    const method = session.metadata?.paymentMethod === "PIX" ? "PIX" : "CARD";
    const intent = await paymentIntentState(paymentIntentId);
    const authorized = method === "CARD" && intent?.status === "requires_capture";
    const paid =
      session.payment_status === "paid" ||
      intent?.status === "succeeded" ||
      event.type === "checkout.session.async_payment_succeeded";

    if (!authorized && !paid) {
      await prisma.stripeEvent.create({ data: { id: event.id, type: event.type } });
      return jsonSuccess({ received: true, pending: true });
    }

    const paymentStatus = authorized ? "AUTHORIZED" : "PAID";

    try {
      if (session.metadata?.bookingId) {
        await confirmBookingPayment({
          kind: "booking",
          id: session.metadata.bookingId,
          method,
          paymentStatus,
          paymentIntentId,
        });
      }

      if (session.metadata?.packageBookingId) {
        await confirmBookingPayment({
          kind: "package",
          id: session.metadata.packageBookingId,
          method,
          paymentStatus,
          paymentIntentId,
        });
      }
    } catch (error) {
      console.error("Stripe webhook payment confirmation failed", error);
      if (session.metadata?.bookingId) {
        await recordPaymentWithoutLosingFunds({
          kind: "booking",
          id: session.metadata.bookingId,
          method,
          paymentStatus,
          paymentIntentId,
        }).catch((recordError) => {
          console.error("Failed to persist late booking payment", recordError);
        });
      }
      if (session.metadata?.packageBookingId) {
        await recordPaymentWithoutLosingFunds({
          kind: "package",
          id: session.metadata.packageBookingId,
          method,
          paymentStatus,
          paymentIntentId,
        }).catch((recordError) => {
          console.error("Failed to persist late package payment", recordError);
        });
      }
    }
  }

  if (
    event.type === "checkout.session.expired" ||
    event.type === "checkout.session.async_payment_failed"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.metadata?.bookingId) {
      await prisma.booking.updateMany({
        where: { id: session.metadata.bookingId, status: "HOLDING", paymentStatus: "PENDING" },
        data: { status: "CANCELLED", paymentStatus: "FAILED", holdExpiresAt: null },
      });
    }
    if (session.metadata?.packageBookingId) {
      await prisma.packageBooking.updateMany({
        where: {
          id: session.metadata.packageBookingId,
          status: "HOLDING",
          paymentStatus: "PENDING",
        },
        data: { status: "CANCELLED", paymentStatus: "FAILED", holdExpiresAt: null },
      });
    }
  }

  await expireCheckoutHolds();

  await prisma.stripeEvent.create({
    data: { id: event.id, type: event.type },
  });

  return jsonSuccess({ received: true });
}
