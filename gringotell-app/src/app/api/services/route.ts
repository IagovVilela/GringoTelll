import { NextRequest } from "next/server";
import type { ServiceCategory } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { serviceSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") as ServiceCategory | null;
  const city = searchParams.get("city") ?? "Rio de Janeiro";

  const services = await prisma.service.findMany({
    where: {
      isActive: true,
      ...(category ? { category } : {}),
      specialist: {
        verificationStatus: "APPROVED",
        city,
      },
    },
    include: {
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

  const service = await prisma.service.create({
    data: {
      specialistId: user.specialistProfile.id,
      ...parsed.data,
    },
  });

  return jsonSuccess({ service });
}
