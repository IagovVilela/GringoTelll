import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const playbook = await prisma.playbook.findUnique({
    where: { slug },
    include: {
      relatedService: { select: { id: true, title: true, titleEn: true } },
      relatedPackage: { select: { slug: true, title: true, titleEn: true } },
    },
  });

  if (!playbook) {
    return jsonError("Playbook not found", 404);
  }

  return jsonSuccess({ playbook });
}
