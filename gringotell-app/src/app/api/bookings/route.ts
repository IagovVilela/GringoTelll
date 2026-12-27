import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { bookingSchema } from "@/lib/validations";
import { calculateFees } from "@/lib/stripe";
import { canCreateBookings, isDemoMode } from "@/lib/demo";
import { assertSlotAvailable, withSpecialistLock } from "@/lib/scheduling";
import { getActiveCancellationPolicy } from "@/lib/policy";
import { trackEvent } from "@/lib/analytics";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const where =
    user.role === "SPECIALIST" && user.specialistProfile
      ? { specialistId: user.specialistProfile.id }
      : { clientId: user.id };

  const bookings = await prisma.booking.findMany({
    where,
    include: {
      service: true,
      client: { select: { name: true, email: true } },
      specialist: {
        select: {
          id: true,
          user: { select: { name: true, email: true } },
        },
      },
      review: true,
    },
    orderBy: { scheduledAt: "desc" },
  });

  return jsonSuccess({ bookings });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "FOREIGNER") {
    return jsonError("Only foreigners can book services", 401);
  }

  if (!canCreateBookings()) {
    return jsonError("Payments are not configured", 503);
  }

  const body = await request.json();
  const parsed = bookingSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
  }

  const service = await prisma.service.findUnique({
    where: { id: parsed.data.serviceId },
    include: {
      specialist: {
        include: {
          user: { select: { name: true, email: true } },
          availabilityRules: { select: { id: true } },
          categoryApprovals: true,
        },
      },
      category: true,
    },
  });

  if (!service || !service.isActive || service.catalogStatus !== "ACTIVE") {
    return jsonError("Service not found", 404);
  }

  if (
    service.specialist.verificationStatus !== "APPROVED" ||
    service.specialist.operationalStatus !== "ACTIVE" ||
    service.specialist.availabilityRules.length === 0
  ) {
    return jsonError("Specialist not available", 400);
  }

  const categoryApproval = service.specialist.categoryApprovals.find(
    (approval) => approval.categoryId === service.categoryId,
  );
  if (!categoryApproval || categoryApproval.status !== "APPROVED") {
    return jsonError("Specialist is not approved for this category", 400);
  }

  const scheduledAt = new Date(parsed.data.scheduledAt);
  const { platformFeeCents } = calculateFees(service.priceCents);
  const policy = await getActiveCancellationPolicy();
  const demo = isDemoMode();

  const previousPaid = await prisma.booking.count({
    where: { clientId: user.id, paymentStatus: "PAID", isDemo: demo },
  });

  let booking;
  try {
    booking = await withSpecialistLock(service.specialistId, async (tx) => {
      await assertSlotAvailable({
        specialistId: service.specialistId,
        scheduledAt,
        durationMin: service.durationMin,
        tx,
      });
      return tx.booking.create({
        data: {
          clientId: user.id,
          specialistId: service.specialistId,
          serviceId: service.id,
          scheduledAt,
          notes: parsed.data.notes,
          totalCents: service.priceCents,
          platformFeeCents,
          status: "PENDING",
          paymentStatus: "PENDING",
          isDemo: demo,
          source: parsed.data.source,
          playbookSlug: parsed.data.playbookSlug,
          policyVersion: policy.version,
          expiresAt: new Date(Date.now() + 24 * 60 * 60_000),
        },
      });
    });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Invalid slot");
  }

  await prisma.policyAcceptance.create({
    data: {
      userId: user.id,
      policyId: policy.id,
      bookingId: booking.id,
    },
  });

  await trackEvent({
    name: previousPaid > 0 ? "repeat_booking" : "booking_created",
    entityId: booking.id,
    source: parsed.data.source ?? parsed.data.playbookSlug,
    isDemo: demo,
  });

  return jsonSuccess({
    booking,
    checkoutUrl: null,
    message: demo
      ? "Request sent. Demo mode: payment is simulated after the specialist accepts."
      : "Request sent. You will pay only after the specialist accepts.",
  });
}
