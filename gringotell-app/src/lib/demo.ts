import { isStripeConfigured } from "@/lib/stripe";

export function isDemoMode(): boolean {
  if (process.env.DEMO_MODE === "true") return true;
  if (process.env.NODE_ENV !== "production" && !isStripeConfigured()) return true;
  return false;
}

export function isStripeTestMode(): boolean {
  const secret = process.env.STRIPE_SECRET_KEY ?? "";
  return secret.startsWith("sk_test_") || process.env.STRIPE_TEST_MODE === "true";
}

export function canCreateBookings(): boolean {
  return isStripeConfigured() || isDemoMode();
}

export function shouldSeedDemoAccounts(): boolean {
  if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "true") {
    return false;
  }
  return process.env.SEED_DEMO_ACCOUNTS !== "false";
}

export function allowedTestCheckoutEmails(): string[] {
  return (process.env.STRIPE_TEST_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function canUseCheckout(user: {
  email: string;
  isDemo?: boolean;
  canCheckoutTest?: boolean;
}): boolean {
  if (isDemoMode() && !isStripeConfigured()) return true;
  if (!isStripeConfigured()) return false;
  if (process.env.NODE_ENV === "production" && isStripeTestMode()) {
    if (user.canCheckoutTest || user.isDemo) return true;
    return allowedTestCheckoutEmails().includes(user.email.toLowerCase());
  }
  return true;
}

export function checkoutIsTest(): boolean {
  return isDemoMode() || isStripeTestMode();
}
