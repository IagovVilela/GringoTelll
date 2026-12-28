import type { PaymentStatus } from "@prisma/client";
import { getActiveCancellationPolicy } from "@/lib/policy";
import { cancelAuthorizedPayment, refundPayment } from "@/lib/payments";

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

export type RefundActor = "client" | "specialist" | "admin";

export async function quoteRefund(input: {
  totalCents: number;
  scheduledAt: Date;
  paidAt?: Date | null;
  createdAt: Date;
  status: string;
  actor: RefundActor;
  clientNoShow?: boolean;
  now?: Date;
}) {
  const policy = await getActiveCancellationPolicy();
  const now = input.now ?? new Date();
  const hoursBefore = (input.scheduledAt.getTime() - now.getTime()) / 3_600_000;
  const paidAt = input.paidAt ?? input.createdAt;
  const daysSincePay = (now.getTime() - paidAt.getTime()) / 86_400_000;
  const serviceStarted = input.status === "IN_PROGRESS" || input.status === "COMPLETED";

  if (input.clientNoShow) {
    return {
      refundPct: policy.clientNoShowRefundPct,
      refundCents: Math.round((input.totalCents * policy.clientNoShowRefundPct) / 100),
      reason: "client-no-show",
    };
  }

  if (input.actor === "specialist" && policy.specialistCancelFullRefund) {
    return { refundPct: 100, refundCents: input.totalCents, reason: "specialist-cancel" };
  }

  if (
    policy.cdcWithdrawalDays > 0 &&
    daysSincePay <= policy.cdcWithdrawalDays &&
    !serviceStarted
  ) {
    return { refundPct: 100, refundCents: input.totalCents, reason: "cdc-withdrawal" };
  }

  const fullHours = policy.fullRefundHours ?? 24;
  if (hoursBefore >= fullHours) {
    return { refundPct: 100, refundCents: input.totalCents, reason: "full-window" };
  }

  const partial = policy.partialRefundPct ?? 50;
  return {
    refundPct: partial,
    refundCents: Math.round((input.totalCents * partial) / 100),
    reason: "partial-window",
  };
}

export async function settleCancellationPayment(input: {
  isDemo: boolean;
  paymentStatus: PaymentStatus;
  stripePaymentIntentId: string | null;
  totalCents: number;
  scheduledAt: Date;
  paidAt?: Date | null;
  createdAt: Date;
  status: string;
  actor: RefundActor;
  clientNoShow?: boolean;
}) {
  const quote = await quoteRefund(input);
  if (input.paymentStatus === "AUTHORIZED") {
    if (!input.isDemo && input.stripePaymentIntentId) {
      await cancelAuthorizedPayment(input.stripePaymentIntentId);
    }
    return { ...quote, paymentStatus: "FAILED" as const };
  }
  if (input.paymentStatus !== "PAID") {
    return { ...quote, paymentStatus: input.paymentStatus };
  }
  if (quote.refundCents <= 0) {
    return { ...quote, paymentStatus: "PAID" as const };
  }
  if (!input.isDemo && input.stripePaymentIntentId) {
    await refundPayment(
      input.stripePaymentIntentId,
      quote.refundCents < input.totalCents ? quote.refundCents : undefined,
    );
  }
  return { ...quote, paymentStatus: "REFUNDED" as const };
}
