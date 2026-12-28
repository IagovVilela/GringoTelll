import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { reviewSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const body = await request.json();
  const parsed = reviewSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
  }

  const booking = await prisma.booking.findUnique({
    where: { id: parsed.data.bookingId },
    include: { review: true },
  });

  if (!booking) {
    return jsonError("Booking not found", 404);
  }

  if (booking.clientId !== user.id) {
    return jsonError("Unauthorized", 401);
  }

  if (booking.status !== "COMPLETED") {
    return jsonError("Can only review completed bookings", 400);
  }

  if (booking.review) {
    return jsonError("Review already submitted", 409);
  }

  const review = await prisma.review.create({
    data: {
      bookingId: booking.id,
      reviewerId: user.id,
      specialistId: booking.specialistId,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    },
  });

  const stats = await prisma.review.aggregate({
    where: {
      specialistId: booking.specialistId,
      booking: { isDemo: false, isTest: false, status: "COMPLETED" },
    },
    _avg: { rating: true },
    _count: { rating: true },
  });

  await prisma.specialistProfile.update({
    where: { id: booking.specialistId },
    data: {
      ratingAvg: stats._avg.rating ?? 0,
      ratingCount: stats._count.rating,
    },
  });

  return jsonSuccess({ review });
}
