import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);

  const body = await request.json();
  if (!body.reason || !body.description) {
    return jsonError("reason and description required");
  }

  const report = await prisma.report.create({
    data: {
      reporterId: user.id,
      specialistId: body.specialistId,
      bookingId: body.bookingId,
      reason: body.reason,
      description: body.description,
    },
  });

  return jsonSuccess({ report }, 201);
}
