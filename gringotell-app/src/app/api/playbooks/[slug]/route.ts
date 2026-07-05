import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const playbook = await prisma.playbook.findUnique({
    where: { slug },
  });

  if (!playbook) {
    return jsonError("Playbook not found", 404);
  }

  return jsonSuccess({ playbook });
}
