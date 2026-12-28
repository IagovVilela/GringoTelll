import { PrismaClient } from "@prisma/client";
import { intervalsOverlap } from "../src/lib/scheduling";

const prisma = new PrismaClient();

async function backfillRequestSentAt() {
  const bookingCount = await prisma.$executeRaw`
    UPDATE "Booking"
    SET "requestSentAt" = "createdAt"
    WHERE "requestSentAt" IS NULL
      AND "status" <> 'HOLDING'
  `;
  const packageCount = await prisma.$executeRaw`
    UPDATE "PackageBooking"
    SET "requestSentAt" = "createdAt"
    WHERE "requestSentAt" IS NULL
      AND "status" <> 'HOLDING'
  `;
  return { bookingCount, packageCount };
}

async function occupies(
  specialistId: string,
  start: Date,
  end: Date,
  ignorePackageBookingId: string,
) {
  const [bookings, packages] = await Promise.all([
    prisma.booking.findMany({
      where: { specialistId, status: { not: "CANCELLED" } },
      include: { service: { select: { durationMin: true } } },
    }),
    prisma.packageBooking.findMany({
      where: {
        specialistId,
        status: { not: "CANCELLED" },
        id: { not: ignorePackageBookingId },
      },
      include: {
        steps: { include: { packageStep: { select: { durationMin: true } } } },
        package: { include: { steps: { select: { durationMin: true } } } },
      },
    }),
  ]);

  const busy = [
    ...bookings.map((booking) => ({
      start: booking.scheduledAt,
      end: new Date(booking.scheduledAt.getTime() + booking.service.durationMin * 60_000),
    })),
    ...packages.flatMap((booking) => {
      const scheduled = booking.steps.filter((step) => step.scheduledAt);
      if (scheduled.length > 0) {
        return scheduled.map((step) => ({
          start: step.scheduledAt as Date,
          end: new Date(
            (step.scheduledAt as Date).getTime() + step.packageStep.durationMin * 60_000,
          ),
        }));
      }
      const duration = booking.package.steps.reduce((sum, step) => sum + step.durationMin, 0);
      return [
        {
          start: booking.scheduledAt,
          end: new Date(booking.scheduledAt.getTime() + duration * 60_000),
        },
      ];
    }),
  ];

  return busy.some((item) => intervalsOverlap({ start, end }, item));
}

async function backfillPackageStepSchedules() {
  const bookings = await prisma.packageBooking.findMany({
    include: {
      steps: { include: { packageStep: true } },
    },
  });

  let filled = 0;
  const pending: string[] = [];

  for (const booking of bookings) {
    const steps = [...booking.steps].sort(
      (a, b) => a.packageStep.sortOrder - b.packageStep.sortOrder,
    );
    if (steps.length === 0 || steps.every((step) => step.scheduledAt)) continue;
    if (steps.some((step) => step.scheduledAt)) {
      pending.push(booking.id);
      continue;
    }

    let cursor = booking.scheduledAt;
    const planned: { id: string; scheduledAt: Date; durationMin: number }[] = [];
    let conflict = false;
    for (const step of steps) {
      const start = cursor;
      const end = new Date(start.getTime() + step.packageStep.durationMin * 60_000);
      if (await occupies(booking.specialistId, start, end, booking.id)) {
        conflict = true;
        break;
      }
      planned.push({ id: step.id, scheduledAt: start, durationMin: step.packageStep.durationMin });
      cursor = end;
    }

    if (conflict) {
      pending.push(booking.id);
      continue;
    }

    for (const item of planned) {
      await prisma.packageBookingStep.update({
        where: { id: item.id },
        data: {
          scheduledAt: item.scheduledAt,
          status: booking.status === "COMPLETED" ? "COMPLETED" : "SCHEDULED",
        },
      });
    }
    filled += planned.length;
  }

  return { filled, pending };
}

async function main() {
  const requests = await backfillRequestSentAt();
  const steps = await backfillPackageStepSchedules();
  console.log(
    JSON.stringify(
      {
        requestSentAt: requests,
        packageSteps: steps,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
