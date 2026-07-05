import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { serviceSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const categorySlug = searchParams.get("category");
  const city = searchParams.get("city") ?? "Rio de Janeiro";

  const services = await prisma.service.findMany({
    where: {
      isActive: true,
      ...(categorySlug
        ? { category: { slug: categorySlug, isActive: true } }
        : {}),
      specialist: {
        verificationStatus: "APPROVED",
        city,
      },
    },
    include: {
      category: { select: { slug: true, name: true, nameEn: true } },
      specialist: {
        include: {
          user: { select: { name: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return jsonSuccess({ services });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "SPECIALIST" || !user.specialistProfile) {
    return jsonError("Unauthorized", 401);
  }

  const body = await request.json();
  const parsed = serviceSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
  }

  const category = await prisma.category.findFirst({
    where: { id: parsed.data.categoryId, isActive: true },
  });
  if (!category) {
    return jsonError("Invalid category");
  }

  const service = await prisma.service.create({
    data: {
      specialistId: user.specialistProfile.id,
      ...parsed.data,
    },
    include: {
      category: { select: { slug: true, name: true, nameEn: true } },
    },
  });

  return jsonSuccess({ service });
}
