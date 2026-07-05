import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonSuccess } from "@/lib/api";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const categorySlug = searchParams.get("category");

  const playbooks = await prisma.playbook.findMany({
    where: {
      published: true,
      ...(categorySlug
        ? { category: { slug: categorySlug, isActive: true } }
        : {}),
    },
    include: {
      category: { select: { slug: true, name: true, nameEn: true } },
    },
    orderBy: { titleEn: "asc" },
  });

  return jsonSuccess({ playbooks });
}
