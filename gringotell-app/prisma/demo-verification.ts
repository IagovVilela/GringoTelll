import type { PrismaClient } from "@prisma/client";

export async function reconcileSpecialistVerification(prisma: PrismaClient) {
  const specialists = await prisma.specialistProfile.findMany({
    include: { user: { select: { id: true, email: true, isDemo: true } } },
  });

  for (const specialist of specialists) {
    const publicDemoDoc =
      !specialist.idDocumentPath &&
      Boolean(
        specialist.idDocumentUrl?.startsWith("/demo/") ||
          specialist.idDocumentUrl?.startsWith("/uploads/"),
      );

    if (
      specialist.verificationStatus === "APPROVED" &&
      (!specialist.idDocumentPath ||
        !specialist.videoIntroUrl ||
        !specialist.idVerifiedAt ||
        !specialist.videoVerifiedAt ||
        publicDemoDoc)
    ) {
      await prisma.specialistProfile.update({
        where: { id: specialist.id },
        data: {
          verificationStatus: "PENDING",
          verifiedAt: null,
          idVerifiedAt: null,
          videoVerifiedAt: null,
          idDocumentUrl: publicDemoDoc ? null : specialist.idDocumentUrl,
        },
      });
    }
  }
}
