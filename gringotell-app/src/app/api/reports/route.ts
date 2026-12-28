import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { reporterOwnsTarget, resolveReportTarget } from "@/lib/reports";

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
  const packageBookingIdInput =
    typeof body.packageBookingId === "string" && body.packageBookingId.trim()
      ? body.packageBookingId.trim()
      : undefined;

  if (specialistId) {
    const specialist = await prisma.specialistProfile.findUnique({
      where: { id: specialistId },
      select: { id: true },
    });
    if (!specialist) return jsonError("Specialist not found", 404);
  }

  let resolvedBookingId: string | undefined;
  let resolvedPackageBookingId: string | undefined;
  const requestedId = packageBookingIdInput ?? bookingId;

  if (requestedId) {
    const target = await resolveReportTarget(requestedId);
    if (!target) return jsonError("Booking not found", 404);
    if (!reporterOwnsTarget(user, target)) {
      return jsonError("Booking does not belong to this reporter", 403);
    }
    if (specialistId && target.specialistId !== specialistId) {
      return jsonError("Booking does not belong to this specialist");
    }
    if (target.kind === "booking") resolvedBookingId = target.id;
    if (target.kind === "package") resolvedPackageBookingId = target.id;
  }

  const report = await prisma.report.create({
    data: {
      reporterId: user.id,
      specialistId,
      bookingId: resolvedBookingId,
      packageBookingId: resolvedPackageBookingId,
      reason: body.reason,
      description: body.description,
    },
  });

  return jsonSuccess({ report }, 201);
}
