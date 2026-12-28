export type CheckoutView = "pay" | "confirmed" | "expired" | "refundReview" | "cancelled";

/**
 * What the checkout page should say. An expired hold is stored as CANCELLED with a FAILED payment,
 * so "not holding anymore" alone never means that something was paid.
 */
export function checkoutView(booking: {
  status: string;
  paymentStatus: string;
  holdActive: boolean;
}): CheckoutView {
  if (booking.status === "HOLDING") return booking.holdActive ? "pay" : "expired";
  if (booking.status === "CANCELLED") {
    if (booking.paymentStatus === "FAILED" || booking.paymentStatus === "PENDING") return "expired";
    return booking.paymentStatus === "REFUNDED" ? "cancelled" : "refundReview";
  }
  return "confirmed";
}
