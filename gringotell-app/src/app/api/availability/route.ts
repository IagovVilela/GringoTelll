import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { listAvailableSlots } from "@/lib/scheduling";

export async function GET(request: NextRequest) {
  const specialistId = request.nextUrl.searchParams.get("specialistId");
  const durationMin = Number(request.nextUrl.searchParams.get("durationMin") ?? "60");

  if (!specialistId) {
    const user = await getCurrentUser();
    if (!user?.specialistProfile) return jsonError("specialistId required");
    const [rules, blocks] = await Promise.all([
      prisma.availabilityRule.findMany({
        where: { specialistId: user.specialistProfile.id },
        orderBy: [{ weekday: "asc" }, { startMinute: "asc" }],
      }),
      prisma.availabilityBlock.findMany({
        where: { specialistId: user.specialistProfile.id },
        orderBy: { startsAt: "asc" },
      }),
    ]);
    return jsonSuccess({ rules, blocks, timezone: "America/Sao_Paulo" });
  }

  const slots = await listAvailableSlots({
    specialistId,
    durationMin,
    from: new Date(),
  });

  return jsonSuccess({
    timezone: "America/Sao_Paulo",
    slots: slots.map((slot) => slot.toISOString()),
  });
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user?.specialistProfile) return jsonError("Unauthorized", 401);

  const body = await request.json();
  const rules = Array.isArray(body.rules) ? body.rules : [];

  await prisma.$transaction([
    prisma.availabilityRule.deleteMany({
      where: { specialistId: user.specialistProfile.id },
    }),
    prisma.availabilityRule.createMany({
      data: rules.map((rule: { weekday: number; startMinute: number; endMinute: number }) => ({
        specialistId: user.specialistProfile!.id,
        weekday: rule.weekday,
        startMinute: rule.startMinute,
        endMinute: rule.endMinute,
      })),
    }),
  ]);

  return jsonSuccess({ ok: true });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user?.specialistProfile) return jsonError("Unauthorized", 401);
  const body = await request.json();
  if (!body.startsAt || !body.endsAt) return jsonError("startsAt and endsAt required");

  const block = await prisma.availabilityBlock.create({
    data: {
      specialistId: user.specialistProfile.id,
      startsAt: new Date(body.startsAt),
      endsAt: new Date(body.endsAt),
      reason: body.reason,
    },
  });
  return jsonSuccess({ block }, 201);
}
