import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export const PILOT_TIMEZONE = "America/Sao_Paulo";
const SLOT_STEP_MIN = 30;

type Interval = { start: Date; end: Date };

function zonedParts(date: Date) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: PILOT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(date).map((part) => [part.type, part.value]),
  );
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: weekdayMap[parts.weekday ?? "Sun"] ?? 0,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

export function formatInPilotTz(date: Date, locale: "en" | "pt"): string {
  return date.toLocaleString(locale === "pt" ? "pt-BR" : "en-US", {
    timeZone: PILOT_TIMEZONE,
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function saoPauloDate(year: number, month: number, day: number, minuteOfDay: number) {
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-03:00`;
  return new Date(iso);
}

export function intervalsOverlap(a: Interval, b: Interval) {
  return a.start < b.end && b.start < a.end;
}

export async function listAvailableSlots(input: {
  specialistId: string;
  durationMin: number;
  from: Date;
  days?: number;
}): Promise<Date[]> {
  const days = input.days ?? 14;
  const [rules, blocks, bookings, packageBookings] = await Promise.all([
    prisma.availabilityRule.findMany({ where: { specialistId: input.specialistId } }),
    prisma.availabilityBlock.findMany({
      where: {
        specialistId: input.specialistId,
        endsAt: { gte: input.from },
      },
    }),
    prisma.booking.findMany({
      where: {
        specialistId: input.specialistId,
        status: { not: "CANCELLED" },
        scheduledAt: { gte: input.from },
      },
      include: { service: { select: { durationMin: true } } },
    }),
    prisma.packageBooking.findMany({
      where: {
        specialistId: input.specialistId,
        status: { not: "CANCELLED" },
        scheduledAt: { gte: input.from },
      },
      include: { package: { include: { steps: { orderBy: { sortOrder: "asc" } } } } },
    }),
  ]);

  if (rules.length === 0) return [];

  const busy: Interval[] = [
    ...bookings.map((booking) => ({
      start: booking.scheduledAt,
      end: new Date(booking.scheduledAt.getTime() + booking.service.durationMin * 60_000),
    })),
    ...packageBookings.map((booking) => {
      const duration = booking.package.steps[0]?.durationMin ?? 120;
      return {
        start: booking.scheduledAt,
        end: new Date(booking.scheduledAt.getTime() + duration * 60_000),
      };
    }),
    ...blocks.map((block) => ({ start: block.startsAt, end: block.endsAt })),
  ];

  const slots: Date[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const day = new Date(input.from.getTime() + offset * 24 * 60 * 60_000);
    const parts = zonedParts(day);
    const dayRules = rules.filter((rule) => rule.weekday === parts.weekday);
    for (const rule of dayRules) {
      for (
        let minute = rule.startMinute;
        minute + input.durationMin <= rule.endMinute;
        minute += SLOT_STEP_MIN
      ) {
        const start = saoPauloDate(parts.year, parts.month, parts.day, minute);
        if (start <= input.from) continue;
        const interval = {
          start,
          end: new Date(start.getTime() + input.durationMin * 60_000),
        };
        if (!busy.some((item) => intervalsOverlap(interval, item))) {
          slots.push(start);
        }
      }
    }
  }

  return slots;
}

export async function withSpecialistLock<T>(
  specialistId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "SpecialistProfile" WHERE id = ${specialistId} FOR UPDATE`;
    return fn(tx);
  });
}

export async function assertSlotAvailable(input: {
  specialistId: string;
  scheduledAt: Date;
  durationMin: number;
  ignoreBookingId?: string;
  tx?: DbClient;
}): Promise<void> {
  const run = async (tx: DbClient) => {
    const end = new Date(input.scheduledAt.getTime() + input.durationMin * 60_000);
    const parts = zonedParts(input.scheduledAt);
    const startMinute = parts.hour * 60 + parts.minute;
    const endMinute = startMinute + input.durationMin;

    const rules = await tx.availabilityRule.findMany({
      where: { specialistId: input.specialistId, weekday: parts.weekday },
    });
    const fitsRule = rules.some(
      (rule) => startMinute >= rule.startMinute && endMinute <= rule.endMinute,
    );
    if (!fitsRule) {
      throw new Error("Selected time is outside specialist availability");
    }

    const blocks = await tx.availabilityBlock.findMany({
      where: {
        specialistId: input.specialistId,
        startsAt: { lt: end },
        endsAt: { gt: input.scheduledAt },
      },
    });
    if (blocks.length > 0) {
      throw new Error("Selected time is blocked");
    }

    const overlapping = await tx.booking.findMany({
      where: {
        specialistId: input.specialistId,
        status: { not: "CANCELLED" },
        ...(input.ignoreBookingId ? { id: { not: input.ignoreBookingId } } : {}),
      },
      include: { service: { select: { durationMin: true } } },
    });

    const bookingConflict = overlapping.some((booking) => {
      const bookingEnd = new Date(
        booking.scheduledAt.getTime() + booking.service.durationMin * 60_000,
      );
      return intervalsOverlap(
        { start: input.scheduledAt, end },
        { start: booking.scheduledAt, end: bookingEnd },
      );
    });
    if (bookingConflict) {
      throw new Error("Selected time overlaps another booking");
    }

    const packageBookings = await tx.packageBooking.findMany({
      where: {
        specialistId: input.specialistId,
        status: { not: "CANCELLED" },
      },
      include: { package: { include: { steps: { orderBy: { sortOrder: "asc" } } } } },
    });
    const packageConflict = packageBookings.some((booking) => {
      const duration = booking.package.steps[0]?.durationMin ?? 120;
      const bookingEnd = new Date(booking.scheduledAt.getTime() + duration * 60_000);
      return intervalsOverlap(
        { start: input.scheduledAt, end },
        { start: booking.scheduledAt, end: bookingEnd },
      );
    });
    if (packageConflict) {
      throw new Error("Selected time overlaps another package booking");
    }
  };

  if (input.tx) {
    await run(input.tx);
    return;
  }

  await withSpecialistLock(input.specialistId, async (tx) => {
    await run(tx);
  });
}
