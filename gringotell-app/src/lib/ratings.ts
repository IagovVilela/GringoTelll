import { prisma } from "@/lib/prisma";

export async function liveSpecialistRating(specialistId: string) {
  const reviews = await prisma.review.findMany({
    where: {
      specialistId,
      booking: { isDemo: false, isTest: false, status: "COMPLETED" },
    },
    select: { rating: true },
  });
  const completed = await prisma.booking.count({
    where: {
      specialistId,
      status: "COMPLETED",
      isDemo: false,
      isTest: false,
    },
  });
  const ratingCount = reviews.length;
  const ratingAvg =
    ratingCount === 0
      ? 0
      : reviews.reduce((sum, review) => sum + review.rating, 0) / ratingCount;
  return { ratingAvg, ratingCount, completed };
}

export async function liveRatingsBySpecialist(specialistIds: string[]) {
  const unique = [...new Set(specialistIds)];
  const entries = await Promise.all(
    unique.map(async (id) => [id, await liveSpecialistRating(id)] as const),
  );
  return new Map(entries);
}
