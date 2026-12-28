import { PrismaClient } from "@prisma/client";
import { access } from "fs/promises";
import path from "path";
import { privateDocumentPath, savePrivateDocument } from "../src/lib/storage";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");

const DEMO_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function fileExists(filePath: string) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const specialists = await prisma.specialistProfile.findMany({
    where: { idDocumentPath: { not: null } },
    include: { user: { select: { id: true, email: true } } },
    orderBy: { user: { email: "asc" } },
  });

  const plan = [];
  for (const specialist of specialists) {
    const relative = specialist.idDocumentPath as string;
    const fileName = path.basename(relative);
    const diskPath = privateDocumentPath(specialist.user.id, fileName);
    plan.push({
      email: specialist.user.email,
      verificationStatus: specialist.verificationStatus,
      idDocumentPath: relative,
      diskPath,
      fileExists: await fileExists(diskPath),
      action: (await fileExists(diskPath)) ? "keep" : "write-demo-placeholder",
    });
  }

  console.log(
    JSON.stringify(
      {
        storageDir: process.env.STORAGE_DIR ?? "(cwd)/storage",
        specialists: plan,
        notes: [
          "No database rows are deleted or re-approved.",
          "Existing files are left unchanged.",
          "Missing demo files are written only with --apply.",
          "Verification status stays as currently defined by admin.",
        ],
      },
      null,
      2,
    ),
  );

  if (!apply) {
    console.log("Dry run only. Re-run with --apply after approval.");
    return;
  }

  for (const item of plan) {
    if (item.action !== "write-demo-placeholder") continue;
    const specialist = specialists.find((row) => row.user.email === item.email);
    if (!specialist) continue;
    await savePrivateDocument(specialist.user.id, path.basename(item.idDocumentPath), DEMO_PNG);
  }
  console.log("Missing demo identity files restored.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
