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

  const mobility = ana.specialistProfile.categoryApprovals.find(
    (item) => item.category.slug === "MOBILITY",
  );
  const plan = {
    email: ana.email,
    verificationStatus: ana.specialistProfile.verificationStatus,
    currentCategory: mobility
      ? { slug: mobility.category.slug, status: mobility.status, reviewedAt: mobility.reviewedAt }
      : null,
    nextCategory: { slug: "MOBILITY", status: "PENDING", reviewedAt: null },
    notes: [
      "No rows or files are deleted.",
      "Profile verification stays PENDING.",
      "Only the Mobility category approval returns to PENDING.",
    ],
  };

  console.log(JSON.stringify(plan, null, 2));

  if (!apply) {
    console.log("Dry run only. Re-run with --apply after approval.");
    return;
  }

  if (!mobility) {
    throw new Error("Ana Mobility category approval was not found");
  }

  await prisma.specialistCategoryApproval.update({
    where: { id: mobility.id },
    data: { status: "PENDING", reviewedAt: null },
  });
  console.log("Ana Mobility category restored to PENDING.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
