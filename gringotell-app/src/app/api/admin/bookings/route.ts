import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import type { BookingStatus, DisputeStatus, PaymentStatus } from "@prisma/client";
import { settleCancellationPayment } from "@/lib/refunds";
import { omitPrivateSpecialistFields } from "@/lib/specialist-profile";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const { searchParams } = request.nextUrl;
  const status = searchParams.get("status") as BookingStatus | null;
  const disputeStatus = searchParams.get("disputeStatus") as DisputeStatus | null;
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");

  const scheduledAt: { gte?: Date; lte?: Date } = {};
  if (dateFrom) scheduledAt.gte = new Date(dateFrom);
  if (dateTo) scheduledAt.lte = new Date(dateTo);

  const bookings = await prisma.booking.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(disputeStatus ? { disputeStatus } : {}),
      ...(Object.keys(scheduledAt).length > 0 ? { scheduledAt } : {}),
    },
    include: {
      client: { select: { id: true, name: true, email: true } },
      specialist: {
        include: { user: { select: { name: true, email: true } } },
      },
      service: {
        select: {
          title: true,
          titleEn: true,
          category: { select: { slug: true, name: true, nameEn: true } },
        },
      },
    },
    orderBy: { scheduledAt: "desc" },
    take: 100,
  });

  return jsonSuccess({
    bookings: bookings.map((booking) => ({
      ...booking,
      specialist: omitPrivateSpecialistFields(booking.specialist),
    })),
  });
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { bookingId, status, disputeStatus, disputeNotes, adminNotes } = body as {
    bookingId?: string;
    status?: BookingStatus;
    disputeStatus?: DisputeStatus;
    disputeNotes?: string;
    adminNotes?: string;
  };

  if (!bookingId) {
    return jsonError("bookingId required");
  }

  const existing =
    status === "CANCELLED"
      ? await prisma.booking.findUnique({ where: { id: bookingId } })
      : null;
  const settled = existing
    ? await settleCancellationPayment({ ...existing, actor: "admin" })
    : null;

  const data: {
    status?: BookingStatus;
    disputeStatus?: DisputeStatus;
    disputeNotes?: string;
    adminNotes?: string;
    paymentStatus?: PaymentStatus;
  } = {};

  if (status) data.status = status;
  if (disputeStatus) data.disputeStatus = disputeStatus;
  if (disputeNotes !== undefined) data.disputeNotes = disputeNotes;
  if (adminNotes !== undefined) data.adminNotes = adminNotes;

  if (settled) {
    data.paymentStatus = settled.paymentStatus;
  }

  if (Object.keys(data).length === 0) {
    return jsonError("No fields to update");
  }

  const booking = await prisma.booking.update({
    where: { id: bookingId },
    data,
  });

  await logAudit(admin.id, "UPDATE_BOOKING", "Booking", bookingId, data);

  return jsonSuccess({ booking });
}
