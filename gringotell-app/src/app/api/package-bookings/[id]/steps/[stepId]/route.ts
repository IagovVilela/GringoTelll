import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; stepId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);
  const { id, stepId } = await params;
  const body = await request.json();

  const booking = await prisma.packageBooking.findUnique({ where: { id } });
  if (!booking) return jsonError("Package booking not found", 404);

  const isSpecialist =
    user.role === "SPECIALIST" && user.specialistProfile?.id === booking.specialistId;
  if (!isSpecialist && user.role !== "ADMIN") {
    return jsonError("Unauthorized", 401);
  }
  if (booking.status !== "CONFIRMED" && booking.status !== "IN_PROGRESS") {
    return jsonError("Package booking is not active");
  }
  if (booking.paymentStatus !== "PAID") {
    return jsonError("Package booking is not paid");
  }

  const existingStep = await prisma.packageBookingStep.findFirst({
    where: { id: stepId, packageBookingId: id },
  });
  if (!existingStep) return jsonError("Step not found", 404);

  const step = await prisma.packageBookingStep.update({
    where: { id: stepId },
    data: {
      status: "COMPLETED",
      summaryPt: body.summaryPt ?? "",
      summaryEn: body.summaryEn ?? "",
      pendingPt: body.pendingPt ?? "",
      pendingEn: body.pendingEn ?? "",
      completedAt: new Date(),
    },
  });

  return jsonSuccess({ step });
}
