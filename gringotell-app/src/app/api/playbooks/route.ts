import { NextRequest } from "next/server";
import type { ServiceCategory } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { jsonSuccess } from "@/lib/api";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") as ServiceCategory | null;

  const playbooks = await prisma.playbook.findMany({
    where: {
      published: true,
      ...(category ? { category } : {}),
    },
    orderBy: { titleEn: "asc" },
  });

  return jsonSuccess({ playbooks });
}
