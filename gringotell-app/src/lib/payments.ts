import { prisma } from "@/lib/prisma";
import { isDemoMode } from "@/lib/demo";
import { calculateFees, stripe } from "@/lib/stripe";
import { trackEvent } from "@/lib/analytics";

export async function startCheckout(input: {
  kind: "booking" | "package";
  id: string;
  title: string;
  amountCents: number;
  successPath: string;
  cancelPath: string;
}) {
  if (!stripe) {
    throw new Error("Stripe is not configured");
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    payment_intent_data: {
      capture_method: "manual",
    },
    line_items: [
      {
        price_data: {
          currency: "brl",
          product_data: { name: input.title },
          unit_amount: input.amountCents,
        },
        quantity: 1,
      },
    ],
    metadata: {
      kind: input.kind,
      bookingId: input.kind === "booking" ? input.id : "",
      packageBookingId: input.kind === "package" ? input.id : "",
    },
    success_url: `${appUrl}${input.successPath}`,
    cancel_url: `${appUrl}${input.cancelPath}`,
  });

  if (input.kind === "booking") {
    await prisma.booking.update({
      where: { id: input.id },
      data: { stripeSessionId: session.id },
    });
  } else {
    await prisma.packageBooking.update({
      where: { id: input.id },
      data: { stripeSessionId: session.id },
    });
  }

  await trackEvent({
    name: "checkout_started",
    entityId: input.id,
    isDemo: false,
  });

  return session.url;
}

export async function captureAuthorizedPayment(paymentIntentId: string) {
  if (!stripe) throw new Error("Stripe is not configured");
  await stripe.paymentIntents.capture(paymentIntentId);
}

export async function cancelAuthorizedPayment(paymentIntentId: string) {
  if (!stripe) return;
  await stripe.paymentIntents.cancel(paymentIntentId);
}

export async function refundPayment(paymentIntentId: string) {
  if (!stripe) throw new Error("Stripe is not configured");
  await stripe.refunds.create({ payment_intent: paymentIntentId });
}

export function feeBreakdown(totalCents: number) {
  return calculateFees(totalCents);
}

export function paymentModeLabel() {
  return isDemoMode() ? "demo" : "live";
}
