import Stripe from "stripe";
import { APP_CONFIG } from "./config";

export const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY)
  : null;

export function isStripeConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  );
}

export function calculateFees(totalCents: number): {
  platformFeeCents: number;
  specialistNetCents: number;
} {
  const platformFeeCents = Math.round(
    totalCents * (APP_CONFIG.platformFeePercent / 100),
  );
  return {
    platformFeeCents,
    specialistNetCents: totalCents - platformFeeCents,
  };
}
