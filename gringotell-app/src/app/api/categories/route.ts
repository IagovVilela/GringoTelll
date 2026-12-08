import { prisma } from "@/lib/prisma";
import { jsonSuccess } from "@/lib/api";

export async function GET() {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      nameEn: true,
      sortOrder: true,
    },
  });

  return jsonSuccess({ categories });
}
