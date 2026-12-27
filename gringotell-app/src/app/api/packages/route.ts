import { prisma } from "@/lib/prisma";
import { jsonSuccess } from "@/lib/api";

export async function GET() {
  const packages = await prisma.package.findMany({
    where: { isActive: true },
    include: { steps: { orderBy: { sortOrder: "asc" } } },
    orderBy: { sortOrder: "asc" },
  });
  return jsonSuccess({ packages });
}
