import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { categorySchema } from "@/lib/validations";

export async function GET() {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { services: true, playbooks: true } },
    },
  });

  return jsonSuccess({ categories });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
  }

  const existing = await prisma.category.findUnique({
    where: { slug: parsed.data.slug },
  });
  if (existing) {
    return jsonError("Category slug already exists", 409);
  }

  const category = await prisma.category.create({
    data: parsed.data,
    include: {
      _count: { select: { services: true, playbooks: true } },
    },
  });

  return jsonSuccess({ category }, 201);
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { id, ...fields } = body as { id?: string } & Record<string, unknown>;

  if (!id) {
    return jsonError("id required");
  }

  const allowed = ["name", "nameEn", "sortOrder", "isActive"] as const;
  const data: Record<string, unknown> = {};
  for (const key of allowed) {
    if (fields[key] !== undefined) {
      data[key] = fields[key];
    }
  }

  if (Object.keys(data).length === 0) {
    return jsonError("No fields to update");
  }

  const category = await prisma.category.update({
    where: { id },
    data,
    include: {
      _count: { select: { services: true, playbooks: true } },
    },
  });

  return jsonSuccess({ category });
}

export async function DELETE(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return jsonError("id required");
  }

  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: { select: { services: true, playbooks: true } },
    },
  });

  if (!category) {
    return jsonError("Category not found", 404);
  }

  const linked = category._count.services + category._count.playbooks;
  if (linked > 0) {
    const updated = await prisma.category.update({
      where: { id },
      data: { isActive: false },
      include: {
        _count: { select: { services: true, playbooks: true } },
      },
    });
    return jsonSuccess({ category: updated, softDeleted: true });
  }

  await prisma.category.delete({ where: { id } });
  return jsonSuccess({ deleted: true });
}
