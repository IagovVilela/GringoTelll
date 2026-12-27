import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";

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
        include: { reviewer: { select: { name: true } } },
      },
      _count: { select: { bookings: { where: { status: "COMPLETED" } } } },
    },
  });

  if (!profile || profile.verificationStatus !== "APPROVED") {
    return jsonError("Specialist not found", 404);
  }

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
      ratingAvg: profile.ratingAvg,
      ratingCount: profile.ratingCount,
      verifiedAt: profile.verifiedAt,
      verifiedLanguages: profile.verifiedLanguages,
      verifiedExperience: profile.verifiedExperience,
      verificationStatus: profile.verificationStatus,
      completedServices: profile._count.bookings,
      categories: profile.categoryApprovals,
      services: profile.services,
      reviews: profile.reviews,
    },
  });
}
