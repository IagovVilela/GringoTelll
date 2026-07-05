import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import type { ServiceCategory } from "@prisma/client";

export async function GET() {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const playbooks = await prisma.playbook.findMany({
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
    category,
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
    category?: ServiceCategory;
    content?: string;
    contentEn?: string;
    steps?: string;
    stepsEn?: string;
    estMinutes?: number;
    city?: string;
    published?: boolean;
  };

  if (!slug || !title || !titleEn || !category) {
    return jsonError("slug, title, titleEn and category required");
  }

  const playbook = await prisma.playbook.create({
    data: {
      slug,
      title,
      titleEn,
      summary: summary ?? "",
      summaryEn: summaryEn ?? "",
      category,
      content: content ?? "",
      contentEn: contentEn ?? "",
      steps: steps ?? "[]",
      stepsEn: stepsEn ?? "[]",
      estMinutes: estMinutes ?? 30,
      city: city ?? "Rio de Janeiro",
      published: published ?? true,
    },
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
    "category",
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

  const playbook = await prisma.playbook.update({
    where: { id },
    data,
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
