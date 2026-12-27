import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import { serviceSchema } from "@/lib/validations";
import { omitPrivateSpecialistFields } from "@/lib/specialist-profile";

const categorySelect = { slug: true, name: true, nameEn: true };

export async function GET(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const specialistId = request.nextUrl.searchParams.get("specialistId");

  const services = await prisma.service.findMany({
    where: specialistId ? { specialistId } : undefined,
    include: {
      category: { select: categorySelect },
      specialist: {
        include: { user: { select: { name: true, email: true } } },
      },
      _count: { select: { bookings: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return jsonSuccess({
    services: services.map((service) => ({
      ...service,
      specialist: omitPrivateSpecialistFields(service.specialist),
    })),
  });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { specialistId, categoryId, ...rest } = body as {
    specialistId?: string;
    categoryId?: string;
  } & Record<string, unknown>;

  if (!specialistId) {
    return jsonError("specialistId required");
  }

  const specialist = await prisma.specialistProfile.findUnique({
    where: { id: specialistId },
  });
  if (!specialist) {
    return jsonError("Specialist not found", 404);
  }

  const parsed = serviceSchema.safeParse({ ...rest, categoryId });
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
  }

  const category = await prisma.category.findUnique({
    where: { id: parsed.data.categoryId },
  });
  if (!category) {
    return jsonError("Category not found", 404);
  }

  const service = await prisma.service.create({
    data: {
      specialistId,
      ...parsed.data,
    },
    include: {
      category: { select: categorySelect },
      specialist: {
        include: { user: { select: { name: true, email: true } } },
      },
      _count: { select: { bookings: true } },
    },
  });

  await logAudit(admin.id, "CREATE_SERVICE", "Service", service.id, {
    specialistId,
    title: service.title,
  });

  return jsonSuccess(
    {
      service: {
        ...service,
        specialist: omitPrivateSpecialistFields(service.specialist),
      },
    },
    201,
  );
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const {
    serviceId,
    isActive,
    priceCents,
    title,
    titleEn,
    description,
    descriptionEn,
    categoryId,
    durationMin,
  } = body as {
    serviceId?: string;
    isActive?: boolean;
    priceCents?: number;
    title?: string;
    titleEn?: string;
    description?: string;
    descriptionEn?: string;
    categoryId?: string;
    durationMin?: number;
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
  if (categoryId !== undefined) data.categoryId = categoryId;
  if (durationMin !== undefined) data.durationMin = durationMin;

  if (Object.keys(data).length === 0) {
    return jsonError("No fields to update");
  }

  if (categoryId) {
    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      return jsonError("Category not found", 404);
    }
  }

  const service = await prisma.service.update({
    where: { id: serviceId },
    data,
    include: {
      category: { select: categorySelect },
      specialist: {
        include: { user: { select: { name: true, email: true } } },
      },
      _count: { select: { bookings: true } },
    },
  });

  await logAudit(admin.id, "UPDATE_SERVICE", "Service", serviceId, data);

  return jsonSuccess({
    service: {
      ...service,
      specialist: omitPrivateSpecialistFields(service.specialist),
    },
  });
}

export async function DELETE(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const serviceId = request.nextUrl.searchParams.get("serviceId");
  if (!serviceId) {
    return jsonError("serviceId required");
  }

  const bookings = await prisma.booking.count({ where: { serviceId } });
  if (bookings > 0) {
    return jsonError("Cannot delete service with existing bookings", 409);
  }

  const existing = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!existing) {
    return jsonError("Service not found", 404);
  }

  await prisma.service.delete({ where: { id: serviceId } });

  await logAudit(admin.id, "DELETE_SERVICE", "Service", serviceId, {
    title: existing.title,
  });

  return jsonSuccess({ deleted: true });
}
