import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const user = await getCurrentUser();

  const task = await prisma.arrivalTask.findUnique({
    where: { id },
    include: { plan: true },
  });
  if (!task) return jsonError("Task not found", 404);

  const guestToken = body.guestToken as string | undefined;
  const allowed =
    (user && task.plan.userId === user.id) ||
    (!task.plan.userId && guestToken === task.plan.guestToken);
  if (!allowed) return jsonError("Unauthorized", 401);

  const updated = await prisma.arrivalTask.update({
    where: { id },
    data: {
      completed: Boolean(body.completed),
      completedAt: body.completed ? new Date() : null,
    },
  });

  return jsonSuccess({ task: updated });
}
