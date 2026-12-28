import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);

  const body = await request.json();
  if (!body.reason || !body.description) {
    return jsonError("reason and description required");
  }

  const specialistId =
    typeof body.specialistId === "string" && body.specialistId.trim()
      ? body.specialistId.trim()
      : undefined;
  const bookingId =
    typeof body.bookingId === "string" && body.bookingId.trim()
      ? body.bookingId.trim()
      : undefined;

  if (specialistId) {
    const specialist = await prisma.specialistProfile.findUnique({
      where: { id: specialistId },
      select: { id: true },
    });
    if (!specialist) return jsonError("Specialist not found", 404);
  }

  if (bookingId) {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: { id: true, clientId: true, specialistId: true },
    });
    if (!booking) return jsonError("Booking not found", 404);
    const ownsBooking =
      booking.clientId === user.id ||
      (user.role === "SPECIALIST" && user.specialistProfile?.id === booking.specialistId) ||
      user.role === "ADMIN";
    if (!ownsBooking) return jsonError("Booking does not belong to this reporter", 403);
    if (specialistId && booking.specialistId !== specialistId) {
      return jsonError("Booking does not belong to this specialist");
    }
  }

  const report = await prisma.report.create({
    data: {
      reporterId: user.id,
      specialistId,
      bookingId,
      reason: body.reason,
      description: body.description,
    },
  });

  return jsonSuccess({ report }, 201);
}
