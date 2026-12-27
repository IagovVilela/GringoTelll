import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { packageBookingSchema } from "@/lib/validations";
import { calculateFees } from "@/lib/stripe";
import { canCreateBookings, isDemoMode } from "@/lib/demo";
import { assertSlotAvailable, withSpecialistLock } from "@/lib/scheduling";
import { getActiveCancellationPolicy } from "@/lib/policy";
import { trackEvent } from "@/lib/analytics";
import { PACKAGE_CATEGORY } from "@/lib/catalog";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "FOREIGNER") {
    return jsonError("Only foreigners can book packages", 401);
  }
  if (!canCreateBookings()) {
    return jsonError("Payments are not configured", 503);
  }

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
  if (
    !specialist ||
    specialist.verificationStatus !== "APPROVED" ||
    specialist.operationalStatus !== "ACTIVE" ||
    specialist.availabilityRules.length === 0
  ) {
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

  const durationMin = pkg.steps[0]?.durationMin ?? 120;
  const scheduledAt = new Date(parsed.data.scheduledAt);
  const { platformFeeCents } = calculateFees(pkg.priceCents);
  const policy = await getActiveCancellationPolicy();
  const demo = isDemoMode();

  let booking;
  try {
    booking = await withSpecialistLock(specialist.id, async (tx) => {
      await assertSlotAvailable({
        specialistId: specialist.id,
        scheduledAt,
        durationMin,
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
          isDemo: demo,
          source: parsed.data.source,
          policyVersion: policy.version,
          expiresAt: new Date(Date.now() + 24 * 60 * 60_000),
          steps: {
            create: pkg.steps.map((step) => ({
              packageStepId: step.id,
              status: "PENDING",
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
  });

  return jsonSuccess({
    booking,
    message: "Package request sent. The same specialist will follow every step.",
  });
}
