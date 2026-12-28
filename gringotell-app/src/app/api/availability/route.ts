import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { holidayOn } from "@/lib/holidays";
import {
  expireCheckoutHolds,
  assignPackageMeetings,
  listAvailableSlots,
  listPackageStartSlots,
  zonedParts,
} from "@/lib/scheduling";

export async function GET(request: NextRequest) {
  await expireCheckoutHolds();

  const specialistId = request.nextUrl.searchParams.get("specialistId");
  const durationMin = Number(request.nextUrl.searchParams.get("durationMin") ?? "60");
  const packageSlug = request.nextUrl.searchParams.get("packageSlug");

  if (!specialistId) {
    const user = await getCurrentUser();
    if (!user || user.role !== "SPECIALIST" || !user.specialistProfile) {
      return jsonError("Unauthorized", 401);
    }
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

  if (packageSlug) {
    const pkg = await prisma.package.findUnique({
      where: { slug: packageSlug },
      include: { steps: { orderBy: { sortOrder: "asc" } } },
    });
    if (!pkg) return jsonError("Package not found", 404);
    const start = request.nextUrl.searchParams.get("start");
    if (start) {
      try {
        const meetings = await assignPackageMeetings({
          specialistId,
          firstStart: new Date(start),
          steps: pkg.steps.map((step) => ({ id: step.id, durationMin: step.durationMin })),
          tx: prisma,
        });
        return jsonSuccess({
          meetings: meetings.map((meeting) => {
            const step = pkg.steps.find((item) => item.id === meeting.packageStepId);
            return {
              packageStepId: meeting.packageStepId,
              scheduledAt: meeting.scheduledAt.toISOString(),
              durationMin: meeting.durationMin,
              title: step?.title ?? "",
              titleEn: step?.titleEn ?? "",
            };
          }),
        });
      } catch (error) {
        return jsonError(error instanceof Error ? error.message : "Could not schedule package meetings");
      }
    }
    const slots = await listPackageStartSlots({
      specialistId,
      steps: pkg.steps.map((step) => ({ id: step.id, durationMin: step.durationMin })),
      from: new Date(),
    });
    const durationMin = pkg.steps[0]?.durationMin ?? 60;
    const from = new Date();
    const open = new Set(
      slots.map((slot) => {
        const parts = zonedParts(slot);
        return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
      }),
    );
    const days = Array.from({ length: 30 }, (_, offset) => {
      const cursor = new Date(from.getTime() + offset * 24 * 60 * 60_000);
      const parts = zonedParts(cursor);
      const key = `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
      const holiday = holidayOn(parts.month, parts.day);
      const weekend = parts.weekday === 0 || parts.weekday === 6;
      const daySlots = slots.filter((slot) => {
        const slotParts = zonedParts(slot);
        return slotParts.year === parts.year && slotParts.month === parts.month && slotParts.day === parts.day;
      });
      return {
        date: key,
        weekday: parts.weekday,
        reason: open.has(key) ? "open" : holiday ? "holiday" : weekend ? "weekend" : "closed",
        holidayEn: holiday?.en ?? null,
        holidayPt: holiday?.pt ?? null,
        slots: daySlots.map((slot) => ({
          start: slot.toISOString(),
          end: new Date(slot.getTime() + durationMin * 60_000).toISOString(),
          durationMin,
        })),
      };
    });
    return jsonSuccess({
      timezone: "America/Sao_Paulo",
      durationMin,
      slots: slots.map((slot) => slot.toISOString()),
      days,
    });
  }

  const from = new Date();
  const slots = await listAvailableSlots({
    specialistId,
    durationMin,
    from,
  });
  const open = new Set(
    slots.map((slot) => {
      const parts = zonedParts(slot);
      return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
    }),
  );
  const days = Array.from({ length: 30 }, (_, offset) => {
    const cursor = new Date(from.getTime() + offset * 24 * 60 * 60_000);
    const parts = zonedParts(cursor);
    const key = `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
    const holiday = holidayOn(parts.month, parts.day);
    const weekend = parts.weekday === 0 || parts.weekday === 6;
    const daySlots = slots.filter((slot) => {
      const slotParts = zonedParts(slot);
      return slotParts.year === parts.year && slotParts.month === parts.month && slotParts.day === parts.day;
    });
    const reason = open.has(key)
      ? "open"
      : holiday
        ? "holiday"
        : weekend
          ? "weekend"
          : "closed";
    return {
      date: key,
      weekday: parts.weekday,
      reason,
      holidayEn: holiday?.en ?? null,
      holidayPt: holiday?.pt ?? null,
      slots: daySlots.map((slot) => ({
        start: slot.toISOString(),
        end: new Date(slot.getTime() + durationMin * 60_000).toISOString(),
        durationMin,
      })),
    };
  });

  return jsonSuccess({
    timezone: "America/Sao_Paulo",
    durationMin,
    slots: slots.map((slot) => slot.toISOString()),
    days,
  });
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user?.specialistProfile || user.role !== "SPECIALIST") {
    return jsonError("Unauthorized", 401);
  }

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
  if (!user?.specialistProfile || user.role !== "SPECIALIST") {
    return jsonError("Unauthorized", 401);
  }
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

export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user?.specialistProfile || user.role !== "SPECIALIST") {
    return jsonError("Unauthorized", 401);
  }
  const blockId = request.nextUrl.searchParams.get("blockId");
  if (!blockId) return jsonError("blockId required");

  const block = await prisma.availabilityBlock.findUnique({ where: { id: blockId } });
  if (!block || block.specialistId !== user.specialistProfile.id) {
    return jsonError("Block not found", 404);
  }

  await prisma.availabilityBlock.delete({ where: { id: blockId } });
  return jsonSuccess({ ok: true });
}
