import { isStripeConfigured } from "@/lib/stripe";

export function isDemoMode(): boolean {
  if (process.env.DEMO_MODE === "true") return true;
  if (process.env.NODE_ENV !== "production" && !isStripeConfigured()) return true;
  return false;
}

export function canCreateBookings(): boolean {
  return isStripeConfigured() || isDemoMode();
}
