import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import { omitPrivateSpecialistFields } from "@/lib/specialist-profile";
import { payoutHoldMs } from "@/lib/payouts";
import type { PayoutStatus } from "@prisma/client";

const SPECIALIST_SHARE = 0.8;

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (admin instanceof Response) return admin;

    const status = request.nextUrl.searchParams.get("status") as PayoutStatus | null;

    const payouts = await prisma.payout.findMany({
    where: {
      ...(status ? { status } : {}),
      OR: [
        { booking: { isDemo: false, isTest: false } },
        { packageBooking: { isDemo: false, isTest: false } },
        { bookingId: null, packageBookingId: null },
      ],
    },
    include: {
      specialist: {
        include: { user: { select: { name: true, email: true } } },
      },
      booking: {
        select: {
          id: true,
          totalCents: true,
          scheduledAt: true,
          service: { select: { title: true } },
        },
      },
      packageBooking: {
        select: {
          id: true,
          totalCents: true,
          scheduledAt: true,
          package: { select: { title: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const pendingBookings = await prisma.booking.findMany({
    where: {
      status: "COMPLETED",
      paymentStatus: "PAID",
      isDemo: false,
      isTest: false,
      disputeStatus: { not: "OPEN" },
      payouts: { none: {} },
      OR: [
        { clientConfirmedCompletionAt: { not: null } },
        { updatedAt: { lte: new Date(Date.now() - payoutHoldMs()) } },
      ],
    },
    include: {
      specialist: {
        include: { user: { select: { name: true } } },
      },
      service: { select: { title: true } },
    },
    orderBy: { scheduledAt: "desc" },
    take: 50,
  });

  const pendingPackageBookings = await prisma.packageBooking.findMany({
    where: {
      status: "COMPLETED",
      paymentStatus: "PAID",
      isDemo: false,
      isTest: false,
      disputeStatus: { not: "OPEN" },
      payouts: { none: {} },
      OR: [
        { clientConfirmedCompletionAt: { not: null } },
        { updatedAt: { lte: new Date(Date.now() - payoutHoldMs()) } },
      ],
    },
    include: {
      specialist: {
        include: { user: { select: { name: true } } },
      },
      package: { select: { title: true } },
    },
    orderBy: { scheduledAt: "desc" },
    take: 50,
  });

  const pendingPayouts = [
    ...pendingBookings.map((b) => ({
      bookingId: b.id,
      specialistId: b.specialistId,
      specialistName: b.specialist.user.name,
      serviceTitle: b.service.title,
      totalCents: b.totalCents,
      payoutCents: Math.round(b.totalCents * SPECIALIST_SHARE),
      scheduledAt: b.scheduledAt,
    })),
    ...pendingPackageBookings.map((b) => ({
      bookingId: b.id,
      specialistId: b.specialistId,
      specialistName: b.specialist.user.name,
      serviceTitle: b.package.title,
      totalCents: b.totalCents,
      payoutCents: Math.round(b.totalCents * SPECIALIST_SHARE),
      scheduledAt: b.scheduledAt,
    })),
  ];

  return jsonSuccess({
    payouts: payouts.map((payout) => ({
      ...payout,
      specialist: omitPrivateSpecialistFields(payout.specialist),
    })),
    pendingPayouts,
  });
  } catch (error) {
    console.error("GET /api/admin/payouts failed:", error);
    return jsonError("Failed to load payouts", 500);
  }
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { bookingId, specialistId, amountCents, notes } = body as {
    bookingId?: string;
    specialistId?: string;
    amountCents?: number;
    notes?: string;
  };

  if (bookingId) {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { payouts: true },
    });

    if (!booking) {
      const packageBooking = await prisma.packageBooking.findUnique({
        where: { id: bookingId },
        include: { payouts: true },
      });
      if (!packageBooking) {
        return jsonError("Booking not found", 404);
      }
      if (packageBooking.isDemo || packageBooking.isTest) {
        return jsonError("Demo bookings cannot be paid out");
      }
      if (packageBooking.status !== "COMPLETED" || packageBooking.paymentStatus !== "PAID") {
        return jsonError("Booking must be completed and paid");
      }
      if (packageBooking.disputeStatus === "OPEN") {
        return jsonError("Booking has an open dispute");
      }
      if (packageBooking.payouts.length > 0) {
        return jsonError("Payout already exists for this booking");
      }
      const payout = await prisma.payout.create({
        data: {
          specialistId: packageBooking.specialistId,
          packageBookingId: packageBooking.id,
          amountCents: amountCents ?? Math.round(packageBooking.totalCents * SPECIALIST_SHARE),
          notes,
        },
      });
      await logAudit(admin.id, "CREATE_PAYOUT", "Payout", payout.id, {
        packageBookingId: packageBooking.id,
        amountCents: payout.amountCents,
      });
      return jsonSuccess({ payout }, 201);
    }
    if (booking.isDemo || booking.isTest) {
      return jsonError("Demo bookings cannot be paid out");
    }
    if (booking.status !== "COMPLETED" || booking.paymentStatus !== "PAID") {
      return jsonError("Booking must be completed and paid");
    }
    if (booking.disputeStatus === "OPEN") {
      return jsonError("Booking has an open dispute");
    }
    if (booking.payouts.length > 0) {
      return jsonError("Payout already exists for this booking");
    }

    const payout = await prisma.payout.create({
      data: {
        specialistId: booking.specialistId,
        bookingId: booking.id,
        amountCents: amountCents ?? Math.round(booking.totalCents * SPECIALIST_SHARE),
        notes,
      },
    });

    await logAudit(admin.id, "CREATE_PAYOUT", "Payout", payout.id, {
      bookingId,
      amountCents: payout.amountCents,
    });

    return jsonSuccess({ payout }, 201);
  }

  if (!specialistId || !amountCents) {
    return jsonError("bookingId or (specialistId + amountCents) required");
  }

  const payout = await prisma.payout.create({
    data: { specialistId, amountCents, notes },
  });

  await logAudit(admin.id, "CREATE_PAYOUT", "Payout", payout.id, {
    specialistId,
    amountCents,
  });

  return jsonSuccess({ payout }, 201);
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { payoutId, status, notes, receiptRef } = body as {
    payoutId?: string;
    status?: PayoutStatus;
    notes?: string;
    receiptRef?: string;
  };

  if (!payoutId || !status) {
    return jsonError("payoutId and status required");
  }

  const existing = await prisma.payout.findUnique({
    where: { id: payoutId },
    include: { booking: true, packageBooking: true },
  });
  if (!existing) return jsonError("Payout not found", 404);
  if (
    existing.booking?.isDemo ||
    existing.booking?.isTest ||
    existing.packageBooking?.isDemo ||
    existing.packageBooking?.isTest
  ) {
    return jsonError("Demo bookings cannot be paid out");
  }
  if (existing.heldReason) return jsonError("Payout is held");
  if (existing.eligibleAt && existing.eligibleAt > new Date() && status === "PAID") {
    return jsonError("Payout is not eligible yet");
  }

  const data: {
    status: PayoutStatus;
    notes?: string;
    paidAt?: Date | null;
    receiptRef?: string;
    paidByAdminId?: string;
  } = {
    status,
  };
  if (notes !== undefined) data.notes = notes;
  if (receiptRef !== undefined) data.receiptRef = receiptRef;
  if (status === "PAID") {
    data.paidAt = new Date();
    data.paidByAdminId = admin.id;
  }
  if (status === "PENDING") data.paidAt = null;

  const payout = await prisma.payout.update({
    where: { id: payoutId },
    data,
  });

  await logAudit(admin.id, "UPDATE_PAYOUT", "Payout", payoutId, { status });

  return jsonSuccess({ payout });
}
