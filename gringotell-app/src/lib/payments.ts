import { prisma } from "@/lib/prisma";
import { isDemoMode } from "@/lib/demo";
import { calculateFees, stripe } from "@/lib/stripe";
import { trackEvent } from "@/lib/analytics";
import type { PaymentMethod } from "@prisma/client";

export async function startCheckout(input: {
  kind: "booking" | "package";
  id: string;
  title: string;
  amountCents: number;
  method: Extract<PaymentMethod, "CARD" | "PIX">;
  successPath: string;
  cancelPath: string;
  holdExpiresAt?: Date | null;
}) {
  if (!stripe) {
    throw new Error("Stripe is not configured");
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const isPix = input.method === "PIX";
  const minExpiry = Math.floor(Date.now() / 1000) + 30 * 60;
  const holdExpiry = input.holdExpiresAt
    ? Math.floor(input.holdExpiresAt.getTime() / 1000)
    : minExpiry;
  const expiresAt = Math.max(minExpiry, holdExpiry);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: isPix ? ["pix"] : ["card"],
    expires_at: expiresAt,
    payment_intent_data: isPix
      ? undefined
      : {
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
      paymentMethod: input.method,
    },
    success_url: `${appUrl}${input.successPath}`,
    cancel_url: `${appUrl}${input.cancelPath}`,
  });

  if (input.kind === "booking") {
    await prisma.booking.update({
      where: { id: input.id },
      data: { stripeSessionId: session.id, paymentMethod: input.method },
    });
  } else {
    await prisma.packageBooking.update({
      where: { id: input.id },
      data: { stripeSessionId: session.id, paymentMethod: input.method },
    });
  }

  await trackEvent({
    name: "checkout_started",
    entityId: input.id,
    isDemo: isDemoMode(),
    isTest: true,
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

export async function refundPayment(paymentIntentId: string, amountCents?: number) {
  if (!stripe) throw new Error("Stripe is not configured");
  await stripe.refunds.create({
    payment_intent: paymentIntentId,
    ...(amountCents && amountCents > 0 ? { amount: amountCents } : {}),
  });
}

export function feeBreakdown(totalCents: number) {
  return calculateFees(totalCents);
}

export function paymentModeLabel() {
  return isDemoMode() ? "demo" : "live";
}
