import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { packageBookingSchema } from "@/lib/validations";
import { calculateFees } from "@/lib/stripe";
import { canCreateBookings, canUseCheckout, checkoutIsTest, isDemoMode } from "@/lib/demo";
import {
  assignPackageMeetings,
  expireCheckoutHolds,
  withSpecialistLock,
} from "@/lib/scheduling";
import { getActiveCancellationPolicy } from "@/lib/policy";
import { trackEvent } from "@/lib/analytics";
import { PACKAGE_CATEGORY } from "@/lib/catalog";
import { holdExpiresAt } from "@/lib/checkout";
import { isSpecialistBookable } from "@/lib/verification";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "FOREIGNER") {
    return jsonError("Only foreigners can book packages", 401);
  }
  if (!canCreateBookings() || !canUseCheckout(user)) {
    return jsonError("Payments are not configured", 503);
  }

  await expireCheckoutHolds();

  const { slug } = await params;
  const parsed = packageBookingSchema.safeParse(await request.json());
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
  }

  const pkg = await prisma.package.findUnique({
    where: { slug },
    include: { steps: { orderBy: { sortOrder: "asc" } } },
  });
  if (!pkg || !pkg.isActive) return jsonError("Package not found", 404);

  const specialist = await prisma.specialistProfile.findUnique({
    where: { id: parsed.data.specialistId },
    include: {
      availabilityRules: { select: { id: true } },
      categoryApprovals: { include: { category: true } },
    },
  });
  if (!specialist || !isSpecialistBookable(specialist)) {
    return jsonError("Specialist not available", 400);
  }

  const requiredCategory = PACKAGE_CATEGORY[pkg.slug];
  if (
    requiredCategory &&
    !specialist.categoryApprovals.some(
      (approval) =>
        approval.category.slug === requiredCategory && approval.status === "APPROVED",
    )
  ) {
    return jsonError("Specialist is not approved for this package", 400);
  }

  const scheduledAt = new Date(parsed.data.scheduledAt);
  const { platformFeeCents } = calculateFees(pkg.priceCents);
  const policy = await getActiveCancellationPolicy();
  const demo = isDemoMode();
  const test = checkoutIsTest();

  const duplicate = await prisma.packageBooking.findFirst({
    where: {
      clientId: user.id,
      packageId: pkg.id,
      scheduledAt,
      status: { in: ["HOLDING", "PENDING", "CONFIRMED", "IN_PROGRESS"] },
    },
  });
  if (duplicate) {
    return jsonError("You already have a booking for this time", 409);
  }

  let booking;
  try {
    booking = await withSpecialistLock(specialist.id, async (tx) => {
      const meetings = await assignPackageMeetings({
        specialistId: specialist.id,
        firstStart: scheduledAt,
        steps: pkg.steps.map((step) => ({ id: step.id, durationMin: step.durationMin })),
        tx,
      });
      return tx.packageBooking.create({
        data: {
          clientId: user.id,
          specialistId: specialist.id,
          packageId: pkg.id,
          scheduledAt,
          notes: parsed.data.notes,
          totalCents: pkg.priceCents,
          platformFeeCents,
          status: "HOLDING",
          paymentStatus: "PENDING",
          isDemo: demo,
          isTest: test,
          source: parsed.data.source,
          policyVersion: policy.version,
          holdExpiresAt: holdExpiresAt(),
          expiresAt: holdExpiresAt(),
          steps: {
            create: meetings.map((meeting) => ({
              packageStepId: meeting.packageStepId,
              status: "SCHEDULED",
              scheduledAt: meeting.scheduledAt,
            })),
          },
        },
        include: { steps: true, package: true },
      });
    });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Invalid slot");
  }

  await prisma.policyAcceptance.create({
    data: { userId: user.id, policyId: policy.id },
  });

  await trackEvent({
    name: "booking_created",
    entityId: booking.id,
    source: parsed.data.source ?? pkg.slug,
    isDemo: demo,
    isTest: test,
  });

  return jsonSuccess({
    booking,
    checkoutPath: `/checkout/package/${booking.id}`,
    message: "Time held for 30 minutes. The specialist is notified only after payment or authorization.",
  });
}
