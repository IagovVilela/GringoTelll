import type { PaymentStatus } from "@prisma/client";

export function refundBlockReason(paymentStatus: PaymentStatus): string | null {
  if (paymentStatus === "REFUNDED") return "Booking is already refunded";
  if (paymentStatus !== "PAID" && paymentStatus !== "AUTHORIZED") {
    return "Only paid or authorized bookings can be refunded";
  }
  return null;
}

export function requireReason(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim().length < 3) {
    throw new Error(`${label} is required`);
  }
  return value.trim();
}
