import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import { slugify } from "@/lib/slug";

const categorySelect = { slug: true, name: true, nameEn: true };

export async function GET() {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const playbooks = await prisma.playbook.findMany({
    include: { category: { select: categorySelect } },
    orderBy: { updatedAt: "desc" },
  });

  return jsonSuccess({ playbooks });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const {
    slug,
    title,
    titleEn,
    summary,
    summaryEn,
    categoryId,
    content,
    contentEn,
    steps,
    stepsEn,
    estMinutes,
    city,
    published,
  } = body as {
    slug?: string;
    title?: string;
    titleEn?: string;
    summary?: string;
    summaryEn?: string;
    categoryId?: string;
    content?: string;
    contentEn?: string;
    steps?: string;
    stepsEn?: string;
    estMinutes?: number;
    city?: string;
    published?: boolean;
  };

  if (!slug || !title || !titleEn || !categoryId) {
    return jsonError("slug, title, titleEn and categoryId required");
  }

  const normalizedSlug = slugify(slug);
  if (!normalizedSlug) {
    return jsonError("Invalid slug");
  }

  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) {
    return jsonError("Category not found", 404);
  }

  const playbook = await prisma.playbook.create({
    data: {
      slug: normalizedSlug,
      title,
      titleEn,
      summary: summary ?? "",
      summaryEn: summaryEn ?? "",
      categoryId,
      content: content ?? "",
      contentEn: contentEn ?? "",
      steps: steps ?? "[]",
      stepsEn: stepsEn ?? "[]",
      estMinutes: estMinutes ?? 30,
      city: city ?? "Rio de Janeiro",
      published: published ?? true,
    },
    include: { category: { select: categorySelect } },
  });

  await logAudit(admin.id, "CREATE_PLAYBOOK", "Playbook", playbook.id, { slug });

  return jsonSuccess({ playbook }, 201);
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { id, ...fields } = body as { id?: string } & Record<string, unknown>;

  if (!id) {
    return jsonError("id required");
  }

  const allowed = [
    "slug",
    "title",
    "titleEn",
    "summary",
    "summaryEn",
    "categoryId",
    "content",
    "contentEn",
    "steps",
    "stepsEn",
    "estMinutes",
    "city",
    "published",
  ];

  const data: Record<string, unknown> = {};
  for (const key of allowed) {
    if (fields[key] !== undefined) {
      data[key] = fields[key];
    }
  }

  if (Object.keys(data).length === 0) {
    return jsonError("No fields to update");
  }

  if (typeof data.slug === "string") {
    const normalizedSlug = slugify(data.slug);
    if (!normalizedSlug) {
      return jsonError("Invalid slug");
    }
    data.slug = normalizedSlug;
  }

  if (fields.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: fields.categoryId as string },
    });
    if (!category) {
      return jsonError("Category not found", 404);
    }
  }

  const playbook = await prisma.playbook.update({
    where: { id },
    data,
    include: { category: { select: categorySelect } },
  });

  await logAudit(admin.id, "UPDATE_PLAYBOOK", "Playbook", id, data);

  return jsonSuccess({ playbook });
}

export async function DELETE(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return jsonError("id required");
  }

  await prisma.playbook.delete({ where: { id } });

  await logAudit(admin.id, "DELETE_PLAYBOOK", "Playbook", id);

  return jsonSuccess({ deleted: true });
}
