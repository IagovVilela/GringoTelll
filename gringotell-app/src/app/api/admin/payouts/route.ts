import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import type { PayoutStatus } from "@prisma/client";

const SPECIALIST_SHARE = 0.8;

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (admin instanceof Response) return admin;

    const status = request.nextUrl.searchParams.get("status") as PayoutStatus | null;

    const payouts = await prisma.payout.findMany({
    where: status ? { status } : undefined,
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
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const pendingBookings = await prisma.booking.findMany({
    where: {
      status: "COMPLETED",
      paymentStatus: "PAID",
      payouts: { none: {} },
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

  const pendingPayouts = pendingBookings.map((b) => ({
    bookingId: b.id,
    specialistId: b.specialistId,
    specialistName: b.specialist.user.name,
    serviceTitle: b.service.title,
    totalCents: b.totalCents,
    payoutCents: Math.round(b.totalCents * SPECIALIST_SHARE),
    scheduledAt: b.scheduledAt,
  }));

  return jsonSuccess({ payouts, pendingPayouts });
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
      return jsonError("Booking not found", 404);
    }
    if (booking.status !== "COMPLETED" || booking.paymentStatus !== "PAID") {
      return jsonError("Booking must be completed and paid");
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
  const { payoutId, status, notes } = body as {
    payoutId?: string;
    status?: PayoutStatus;
    notes?: string;
  };

  if (!payoutId || !status) {
    return jsonError("payoutId and status required");
  }

  const data: { status: PayoutStatus; notes?: string; paidAt?: Date | null } = {
    status,
  };
  if (notes !== undefined) data.notes = notes;
  if (status === "PAID") data.paidAt = new Date();
  if (status === "PENDING") data.paidAt = null;

  const payout = await prisma.payout.update({
    where: { id: payoutId },
    data,
  });

  await logAudit(admin.id, "UPDATE_PAYOUT", "Payout", payoutId, { status });

  return jsonSuccess({ payout });
}
