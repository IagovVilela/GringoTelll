import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "SPECIALIST" || !user.specialistProfile) {
    return jsonError("Unauthorized", 401);
  }

  const payouts = await prisma.payout.findMany({
    where: { specialistId: user.specialistProfile.id },
    include: {
      booking: { select: { service: { select: { title: true, titleEn: true } }, totalCents: true, platformFeeCents: true } },
      packageBooking: { select: { package: { select: { title: true, titleEn: true } }, totalCents: true, platformFeeCents: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return jsonSuccess({
    payouts: payouts.map((payout) => ({
      id: payout.id,
      amountCents: payout.amountCents,
      status: payout.status,
      eligibleAt: payout.eligibleAt,
      paidAt: payout.paidAt,
      heldReason: payout.heldReason,
      title: payout.booking?.service.title ?? payout.packageBooking?.package.title ?? null,
      titleEn: payout.booking?.service.titleEn ?? payout.packageBooking?.package.titleEn ?? null,
      totalCents: payout.booking?.totalCents ?? payout.packageBooking?.totalCents ?? payout.amountCents,
      platformFeeCents: payout.booking?.platformFeeCents ?? payout.packageBooking?.platformFeeCents ?? 0,
    })),
  });
}
