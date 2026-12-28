import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { liveSpecialistRating } from "@/lib/ratings";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const profile = await prisma.specialistProfile.findUnique({
    where: { id },
    include: {
      user: { select: { name: true } },
      categoryApprovals: {
        include: { category: { select: { slug: true, name: true, nameEn: true } } },
      },
      services: {
        where: { isActive: true, catalogStatus: "ACTIVE" },
        include: { category: { select: { slug: true, name: true, nameEn: true } } },
      },
      reviews: {
        take: 10,
        orderBy: { createdAt: "desc" },
        where: { booking: { isDemo: false, isTest: false, status: "COMPLETED" } },
        include: { reviewer: { select: { name: true } } },
      },
    },
  });

  if (!profile || profile.verificationStatus !== "APPROVED") {
    return jsonError("Specialist not found", 404);
  }

  const rating = await liveSpecialistRating(profile.id);

  return jsonSuccess({
    specialist: {
      id: profile.id,
      name: profile.user.name,
      bio: profile.bio,
      languages: profile.languages,
      neighborhoods: profile.neighborhoods,
      city: profile.city,
      photoUrl: profile.photoUrl,
      videoIntroUrl: profile.videoIntroUrl,
      ratingAvg: rating.ratingAvg,
      ratingCount: rating.ratingCount,
      verifiedAt: profile.verifiedAt,
      verifiedLanguages: profile.verifiedLanguages,
      verifiedExperience: profile.verifiedExperience,
      verificationStatus: profile.verificationStatus,
      completedServices: rating.completed,
      categories: profile.categoryApprovals,
      services: profile.services,
      reviews: profile.reviews,
    },
  });
}
