import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { APP_CONFIG } from "@/lib/config";
import { holidayOn } from "@/lib/holidays";

type DbClient = Prisma.TransactionClient | typeof prisma;

export const PILOT_TIMEZONE = "America/Sao_Paulo";
const SLOT_STEP_MIN = 30;

type Interval = { start: Date; end: Date };

export function zonedParts(date: Date) {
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

function withBuffer(interval: Interval): Interval {
  const bufferMs = APP_CONFIG.bookingBufferMin * 60_000;
  return {
    start: new Date(interval.start.getTime() - bufferMs),
    end: new Date(interval.end.getTime() + bufferMs),
  };
}

function occupyingStatusFilter() {
  return { not: "CANCELLED" as const };
}

export async function expireCheckoutHolds(db: DbClient = prisma): Promise<number> {
  const now = new Date();
  const bookingResult = await db.booking.updateMany({
    where: {
      status: "HOLDING",
      holdExpiresAt: { lte: now },
      paymentStatus: "PENDING",
    },
    data: {
      status: "CANCELLED",
      paymentStatus: "FAILED",
      holdExpiresAt: null,
    },
  });
  const packageResult = await db.packageBooking.updateMany({
    where: {
      status: "HOLDING",
      holdExpiresAt: { lte: now },
      paymentStatus: "PENDING",
    },
    data: {
      status: "CANCELLED",
      paymentStatus: "FAILED",
      holdExpiresAt: null,
    },
  });
  return bookingResult.count + packageResult.count;
}

async function loadBusyIntervals(
  db: DbClient,
  specialistId: string,
  from: Date,
  ignore?: { bookingId?: string; packageBookingId?: string },
): Promise<Interval[]> {
  await expireCheckoutHolds(db);

  const [blocks, bookings, packageBookings] = await Promise.all([
    db.availabilityBlock.findMany({
      where: { specialistId, endsAt: { gte: from } },
    }),
    db.booking.findMany({
      where: {
        specialistId,
        status: occupyingStatusFilter(),
        ...(ignore?.bookingId ? { id: { not: ignore.bookingId } } : {}),
      },
      include: { service: { select: { durationMin: true } } },
    }),
    db.packageBooking.findMany({
      where: {
        specialistId,
        status: occupyingStatusFilter(),
        ...(ignore?.packageBookingId ? { id: { not: ignore.packageBookingId } } : {}),
      },
      include: {
        steps: { include: { packageStep: { select: { durationMin: true } } } },
        package: { include: { steps: { orderBy: { sortOrder: "asc" } } } },
      },
    }),
  ]);

  const busy: Interval[] = [
    ...blocks.map((block) => ({ start: block.startsAt, end: block.endsAt })),
    ...bookings.map((booking) => ({
      start: booking.scheduledAt,
      end: new Date(booking.scheduledAt.getTime() + booking.service.durationMin * 60_000),
    })),
  ];

  for (const booking of packageBookings) {
    const scheduledSteps = booking.steps.filter((step) => step.scheduledAt);
    if (scheduledSteps.length > 0) {
      for (const step of scheduledSteps) {
        const start = step.scheduledAt as Date;
        busy.push({
          start,
          end: new Date(start.getTime() + step.packageStep.durationMin * 60_000),
        });
      }
      continue;
    }
    const duration = booking.package.steps[0]?.durationMin ?? 120;
    busy.push({
      start: booking.scheduledAt,
      end: new Date(booking.scheduledAt.getTime() + duration * 60_000),
    });
  }

  return busy.map(withBuffer);
}

export async function listAvailableSlots(input: {
  specialistId: string;
  durationMin: number;
  from: Date;
  days?: number;
  tx?: DbClient;
  extraBusy?: Interval[];
}): Promise<Date[]> {
  const db = input.tx ?? prisma;
  const days = input.days ?? 30;
  const rules = await db.availabilityRule.findMany({
    where: { specialistId: input.specialistId },
  });
  if (rules.length === 0) return [];

  const busy = [
    ...(await loadBusyIntervals(db, input.specialistId, input.from)),
    ...(input.extraBusy ?? []).map(withBuffer),
  ];
  return listSlotsFromBusy({
    rules,
    busy,
    durationMin: input.durationMin,
    from: input.from,
    days,
  });
}

function listSlotsFromBusy(input: {
  rules: { weekday: number; startMinute: number; endMinute: number }[];
  busy: Interval[];
  durationMin: number;
  from: Date;
  days?: number;
}): Date[] {
  const days = input.days ?? 30;
  const slots: Date[] = [];

  for (let offset = 0; offset < days; offset += 1) {
    const day = new Date(input.from.getTime() + offset * 24 * 60 * 60_000);
    const parts = zonedParts(day);
    if (holidayOn(parts.month, parts.day)) continue;
    const dayRules = input.rules.filter((rule) => rule.weekday === parts.weekday);
    for (const rule of dayRules) {
      for (
        let minute = rule.startMinute;
        minute + input.durationMin <= rule.endMinute;
        minute += SLOT_STEP_MIN
      ) {
        const start = saoPauloDate(parts.year, parts.month, parts.day, minute);
        if (start <= input.from) continue;
        const interval = withBuffer({
          start,
          end: new Date(start.getTime() + input.durationMin * 60_000),
        });
        if (!input.busy.some((item) => intervalsOverlap(interval, item))) {
          slots.push(start);
        }
      }
    }
  }

  return slots;
}

function canPlacePackageMeetings(input: {
  firstStart: Date;
  steps: { id: string; durationMin: number }[];
  rules: { weekday: number; startMinute: number; endMinute: number }[];
  busy: Interval[];
}): boolean {
  const assigned: Interval[] = [];
  let cursor = input.firstStart;

  for (const [index, step] of input.steps.entries()) {
    const start =
      index === 0
        ? input.firstStart
        : listSlotsFromBusy({
            rules: input.rules,
            busy: [...input.busy, ...assigned.map(withBuffer)],
            durationMin: step.durationMin,
            from: cursor,
            days: 30,
          })[0] ?? null;
    if (!start) return false;

    const interval = {
      start,
      end: new Date(start.getTime() + step.durationMin * 60_000),
    };
    const buffered = withBuffer(interval);
    if (input.busy.some((item) => intervalsOverlap(buffered, item))) return false;
    if (assigned.some((item) => intervalsOverlap(interval, item))) return false;

    assigned.push(interval);
    cursor = interval.end;
  }

  return true;
}

export async function withSpecialistLock<T>(
  specialistId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "SpecialistProfile" WHERE id = ${specialistId} FOR UPDATE`;
    await expireCheckoutHolds(tx);
    return fn(tx);
  });
}

export async function isSlotFree(input: {
  specialistId: string;
  scheduledAt: Date;
  durationMin: number;
  ignoreBookingId?: string;
  ignorePackageBookingId?: string;
  tx?: DbClient;
}): Promise<boolean> {
  const db = input.tx ?? prisma;
  const end = new Date(input.scheduledAt.getTime() + input.durationMin * 60_000);
  const candidate = withBuffer({ start: input.scheduledAt, end });
  const busy = await loadBusyIntervals(db, input.specialistId, input.scheduledAt, {
    bookingId: input.ignoreBookingId,
    packageBookingId: input.ignorePackageBookingId,
  });
  return !busy.some((item) => intervalsOverlap(candidate, item));
}

export async function assertSlotAvailable(input: {
  specialistId: string;
  scheduledAt: Date;
  durationMin: number;
  ignoreBookingId?: string;
  ignorePackageBookingId?: string;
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

    const candidate = withBuffer({ start: input.scheduledAt, end });
    const busy = await loadBusyIntervals(tx, input.specialistId, input.scheduledAt, {
      bookingId: input.ignoreBookingId,
      packageBookingId: input.ignorePackageBookingId,
    });
    if (busy.some((item) => intervalsOverlap(candidate, item))) {
      throw new Error("Selected time overlaps another booking");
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

export async function assignPackageMeetings(input: {
  specialistId: string;
  firstStart: Date;
  steps: { id: string; durationMin: number }[];
  tx: DbClient;
  ignorePackageBookingId?: string;
}): Promise<{ packageStepId: string; scheduledAt: Date; durationMin: number }[]> {
  if (input.steps.length === 0) {
    throw new Error("Package has no steps");
  }

  const assigned: { packageStepId: string; scheduledAt: Date; durationMin: number }[] = [];
  let cursor = input.firstStart;

  for (const [index, step] of input.steps.entries()) {
    let start = index === 0 ? input.firstStart : null;
    if (!start) {
      const slots = await listAvailableSlots({
        specialistId: input.specialistId,
        durationMin: step.durationMin,
        from: cursor,
        days: 30,
        tx: input.tx,
        extraBusy: assigned.map((item) => ({
          start: item.scheduledAt,
          end: new Date(item.scheduledAt.getTime() + item.durationMin * 60_000),
        })),
      });
      start = slots[0] ?? null;
    }
    if (!start) {
      throw new Error("Could not schedule every package meeting");
    }

    await assertSlotAvailable({
      specialistId: input.specialistId,
      scheduledAt: start,
      durationMin: step.durationMin,
      ignorePackageBookingId: input.ignorePackageBookingId,
      tx: input.tx,
    });

    for (const previous of assigned) {
      const previousEnd = new Date(previous.scheduledAt.getTime() + previous.durationMin * 60_000);
      if (
        intervalsOverlap(
          { start, end: new Date(start.getTime() + step.durationMin * 60_000) },
          { start: previous.scheduledAt, end: previousEnd },
        )
      ) {
        throw new Error("Package meetings overlap");
      }
    }

    assigned.push({
      packageStepId: step.id,
      scheduledAt: start,
      durationMin: step.durationMin,
    });
    cursor = new Date(start.getTime() + step.durationMin * 60_000);
  }

  return assigned;
}

export async function listPackageStartSlots(input: {
  specialistId: string;
  steps: { id: string; durationMin: number }[];
  from: Date;
}): Promise<Date[]> {
  const first = input.steps[0];
  if (!first) return [];

  await expireCheckoutHolds();
  const rules = await prisma.availabilityRule.findMany({
    where: { specialistId: input.specialistId },
  });
  if (rules.length === 0) return [];

  const busy = await loadBusyIntervals(prisma, input.specialistId, input.from);
  const candidates = listSlotsFromBusy({
    rules,
    busy,
    durationMin: first.durationMin,
    from: input.from,
    days: 30,
  });

  return candidates.filter((start) =>
    canPlacePackageMeetings({
      firstStart: start,
      steps: input.steps,
      rules,
      busy,
    }),
  );
}
