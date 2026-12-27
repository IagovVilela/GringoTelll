import { randomBytes } from "crypto";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { tasksForAnswers } from "@/lib/arrival";
import { trackEvent } from "@/lib/analytics";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  const guestToken = request.nextUrl.searchParams.get("guestToken");

  if (user) {
    const owned = await prisma.arrivalPlan.findFirst({
      where: { userId: user.id },
      include: { tasks: { orderBy: { sortOrder: "asc" } } },
      orderBy: { updatedAt: "desc" },
    });
    if (owned) return jsonSuccess({ plan: owned });

    if (guestToken) {
      const guestPlan = await prisma.arrivalPlan.findUnique({
        where: { guestToken },
        include: { tasks: { orderBy: { sortOrder: "asc" } } },
      });
      if (guestPlan && (guestPlan.userId === null || guestPlan.userId === user.id)) {
        return jsonSuccess({ plan: guestPlan });
      }
    }

    return jsonSuccess({ plan: null });
  }

  const plan = guestToken
    ? await prisma.arrivalPlan.findUnique({
        where: { guestToken },
        include: { tasks: { orderBy: { sortOrder: "asc" } } },
      })
    : null;

  return jsonSuccess({ plan });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  const body = await request.json();

  if (body.action === "claim") {
    if (!user || !body.guestToken) {
      return jsonError("Login required to save the arrival list", 401);
    }
    const claimed = await prisma.arrivalPlan.updateMany({
      where: { guestToken: body.guestToken, userId: null },
      data: { userId: user.id },
    });
    const claimedPlan = await prisma.arrivalPlan.findUnique({
      where: { guestToken: body.guestToken },
      include: { tasks: { orderBy: { sortOrder: "asc" } } },
    });
    const plan =
      claimedPlan?.userId === user.id
        ? claimedPlan
        : await prisma.arrivalPlan.findFirst({
            where: { userId: user.id },
            include: { tasks: { orderBy: { sortOrder: "asc" } } },
            orderBy: { updatedAt: "desc" },
          });
    return jsonSuccess({ claimed: claimed.count, plan });
  }

  if (!body.arrivalDate || !body.stayReason || !body.language) {
    return jsonError("arrivalDate, stayReason and language are required");
  }

  let guestToken = body.guestToken || randomBytes(16).toString("hex");
  const existing = body.guestToken
    ? await prisma.arrivalPlan.findUnique({ where: { guestToken: body.guestToken } })
    : null;
  if (existing?.userId && existing.userId !== user?.id) {
    guestToken = randomBytes(16).toString("hex");
  }
  const tasks = tasksForAnswers(Array.isArray(body.tasks) ? body.tasks : []);

  const plan = await prisma.arrivalPlan.upsert({
    where: { guestToken },
    update: {
      userId: user?.id,
      arrivalDate: new Date(body.arrivalDate),
      stayReason: body.stayReason,
      language: body.language,
      tasks: {
        deleteMany: {},
        create: tasks,
      },
    },
    create: {
      guestToken,
      userId: user?.id,
      arrivalDate: new Date(body.arrivalDate),
      stayReason: body.stayReason,
      language: body.language,
      tasks: { create: tasks },
    },
    include: { tasks: { orderBy: { sortOrder: "asc" } } },
  });

  await trackEvent({
    name: "arrival_plan_created",
    entityId: plan.id,
    source: body.stayReason,
  });

  return jsonSuccess({ plan });
}
