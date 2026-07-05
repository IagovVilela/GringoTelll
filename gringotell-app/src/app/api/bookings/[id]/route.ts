import { NextRequest } from "next/server";
import type { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);

  const { id } = await params;
  const body = await request.json();
  const status = body.status as BookingStatus;

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { specialist: true },
  });

  if (!booking) return jsonError("Booking not found", 404);

  const isSpecialist =
    user.role === "SPECIALIST" &&
    user.specialistProfile?.id === booking.specialistId;
  const isAdmin = user.role === "ADMIN";

  if (!isSpecialist && !isAdmin) {
    return jsonError("Unauthorized", 401);
  }

  const validTransitions: Record<string, BookingStatus[]> = {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["IN_PROGRESS", "CANCELLED"],
    IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  };

  const allowed = validTransitions[booking.status] ?? [];
  if (!allowed.includes(status)) {
    return jsonError(`Cannot transition from ${booking.status} to ${status}`);
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { status },
  });

  return jsonSuccess({ booking: updated });
}
