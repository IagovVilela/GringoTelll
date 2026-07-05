import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const specialistId = request.nextUrl.searchParams.get("specialistId");

  const services = await prisma.service.findMany({
    where: specialistId ? { specialistId } : undefined,
    include: {
      specialist: {
        include: { user: { select: { name: true, email: true } } },
      },
      _count: { select: { bookings: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return jsonSuccess({ services });
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { serviceId, isActive, priceCents, title, titleEn, description, descriptionEn } =
    body as {
      serviceId?: string;
      isActive?: boolean;
      priceCents?: number;
      title?: string;
      titleEn?: string;
      description?: string;
      descriptionEn?: string;
    };

  if (!serviceId) {
    return jsonError("serviceId required");
  }

  const data: Record<string, unknown> = {};
  if (isActive !== undefined) data.isActive = isActive;
  if (priceCents !== undefined) data.priceCents = priceCents;
  if (title !== undefined) data.title = title;
  if (titleEn !== undefined) data.titleEn = titleEn;
  if (description !== undefined) data.description = description;
  if (descriptionEn !== undefined) data.descriptionEn = descriptionEn;

  if (Object.keys(data).length === 0) {
    return jsonError("No fields to update");
  }

  const service = await prisma.service.update({
    where: { id: serviceId },
    data,
  });

  await logAudit(admin.id, "UPDATE_SERVICE", "Service", serviceId, data);

  return jsonSuccess({ service });
}
