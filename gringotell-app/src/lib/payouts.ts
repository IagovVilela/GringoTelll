import { prisma } from "@/lib/prisma";
import { APP_CONFIG } from "@/lib/config";

export function payoutHoldMs() {
  return APP_CONFIG.payoutHoldHours * 60 * 60_000;
}

export function payoutEligibleAt(from = new Date(), immediate = false) {
  return immediate ? from : new Date(from.getTime() + payoutHoldMs());
}

export async function ensureBookingPayout(input: {
  bookingId: string;
  immediate?: boolean;
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    include: { payouts: true },
  });
  if (!booking) return null;
  if (booking.isDemo || booking.isTest) return null;
  if (booking.status !== "COMPLETED" || booking.paymentStatus !== "PAID") return null;
  if (booking.disputeStatus === "OPEN") return booking.payouts[0] ?? null;

  const eligibleAt = payoutEligibleAt(new Date(), Boolean(input.immediate));
  if (booking.payouts[0]) {
    if (input.immediate && booking.payouts[0].status !== "PAID") {
      return prisma.payout.update({
        where: { id: booking.payouts[0].id },
        data: { eligibleAt, heldReason: null },
      });
    }
    return booking.payouts[0];
  }

  return prisma.payout.create({
    data: {
      specialistId: booking.specialistId,
      bookingId: booking.id,
      amountCents: booking.totalCents - booking.platformFeeCents,
      status: "PENDING",
      eligibleAt,
    },
  });
}

export async function ensurePackagePayout(input: {
  packageBookingId: string;
  immediate?: boolean;
}) {
  const booking = await prisma.packageBooking.findUnique({
    where: { id: input.packageBookingId },
    include: { payouts: true },
  });
  if (!booking) return null;
  if (booking.isDemo || booking.isTest) return null;
  if (booking.status !== "COMPLETED" || booking.paymentStatus !== "PAID") return null;
  if (booking.disputeStatus === "OPEN") return booking.payouts[0] ?? null;

  const eligibleAt = payoutEligibleAt(new Date(), Boolean(input.immediate));
  if (booking.payouts[0]) {
    if (input.immediate && booking.payouts[0].status !== "PAID") {
      return prisma.payout.update({
        where: { id: booking.payouts[0].id },
        data: { eligibleAt, heldReason: null },
      });
    }
    return booking.payouts[0];
  }

  return prisma.payout.create({
    data: {
      specialistId: booking.specialistId,
      packageBookingId: booking.id,
      amountCents: booking.totalCents - booking.platformFeeCents,
      status: "PENDING",
      eligibleAt,
    },
  });
}
