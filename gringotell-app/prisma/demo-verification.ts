import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";

const DEMO_EMAILS = [
  "maria@example.com",
  "carlos@example.com",
];

const ONE_BY_ONE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export async function reconcileSpecialistVerification(prisma: PrismaClient) {
  const demoMode =
    process.env.DEMO_MODE === "true" ||
    (process.env.NODE_ENV !== "production" && !process.env.STRIPE_SECRET_KEY);

  const specialists = await prisma.specialistProfile.findMany({
    include: { user: { select: { id: true, email: true, isDemo: true } } },
  });

  for (const specialist of specialists) {
    const isDemoSpecialist =
      specialist.user.isDemo || DEMO_EMAILS.includes(specialist.user.email);

    if (demoMode && isDemoSpecialist) {
      const root = process.env.STORAGE_DIR
        ? path.join(process.env.STORAGE_DIR, "verification", specialist.user.id)
        : path.join(process.cwd(), "storage", "verification", specialist.user.id);
      await mkdir(root, { recursive: true });
      const fileName = "demo-id.png";
      await writeFile(path.join(root, fileName), ONE_BY_ONE_PNG);
      const idDocumentPath = `storage/verification/${specialist.user.id}/${fileName}`;

      await prisma.specialistProfile.update({
        where: { id: specialist.id },
        data: {
          idDocumentPath,
          idDocumentUrl: null,
          videoIntroUrl:
            specialist.videoIntroUrl ??
            "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
          idVerifiedAt: specialist.idVerifiedAt ?? new Date(),
          videoVerifiedAt: specialist.videoVerifiedAt ?? new Date(),
          verificationStatus: "APPROVED",
          verifiedAt: specialist.verifiedAt ?? new Date(),
        },
      });
      continue;
    }

    const publicDemoDoc =
      !specialist.idDocumentPath &&
      Boolean(specialist.idDocumentUrl?.startsWith("/demo/") || specialist.idDocumentUrl?.startsWith("/uploads/"));

    if (
      specialist.verificationStatus === "APPROVED" &&
      (!specialist.idDocumentPath || !specialist.videoIntroUrl || !specialist.idVerifiedAt || !specialist.videoVerifiedAt || publicDemoDoc)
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
