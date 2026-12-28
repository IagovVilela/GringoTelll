import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");

async function main() {
  const ana = await prisma.user.findUnique({
    where: { email: "ana@example.com" },
    include: {
      specialistProfile: {
        include: { categoryApprovals: { include: { category: true } } },
      },
    },
  });

  if (!ana?.specialistProfile) {
    throw new Error("Ana Costa was not found");
  }

  const profile = ana.specialistProfile;
  const plan = {
    email: ana.email,
    name: ana.name,
    current: {
      verificationStatus: profile.verificationStatus,
      verifiedAt: profile.verifiedAt,
      idVerifiedAt: profile.idVerifiedAt,
      videoVerifiedAt: profile.videoVerifiedAt,
      idDocumentPath: profile.idDocumentPath,
      videoIntroUrl: profile.videoIntroUrl,
      categories: profile.categoryApprovals.map((item) => ({
        slug: item.category.slug,
        status: item.status,
      })),
    },
    next: {
      verificationStatus: "PENDING",
      verifiedAt: null,
      idVerifiedAt: null,
      videoVerifiedAt: null,
      keepIdDocumentPath: profile.idDocumentPath,
      keepVideoIntroUrl: profile.videoIntroUrl,
      keepCategoryApprovals: true,
    },
    notes: [
      "No rows or files are deleted.",
      "Demo identity files stay on disk if present.",
      "Category approvals stay unchanged.",
      "Only admin-defined pending status is restored.",
    ],
  };

  console.log(JSON.stringify(plan, null, 2));

  if (!apply) {
    console.log("Dry run only. Re-run with --apply after approval.");
    return;
  }

  await prisma.specialistProfile.update({
    where: { id: profile.id },
    data: {
      verificationStatus: "PENDING",
      verifiedAt: null,
      idVerifiedAt: null,
      videoVerifiedAt: null,
    },
  });
  console.log("Ana restored to PENDING.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
