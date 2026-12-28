import path from "path";
import { PrismaClient } from "@prisma/client";
import { assignPackageMeetings } from "../src/lib/scheduling";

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

export async function backfillPackageStepSchedules(onlyIds?: string[]) {
  const bookings = await prisma.packageBooking.findMany({
    where: onlyIds ? { id: { in: onlyIds } } : undefined,
    include: {
      steps: { include: { packageStep: true } },
    },
  });

  let filled = 0;
  const pending: { id: string; reason: string }[] = [];

  for (const booking of bookings) {
    const steps = [...booking.steps].sort(
      (a, b) => a.packageStep.sortOrder - b.packageStep.sortOrder,
    );
    if (steps.length === 0 || steps.every((step) => step.scheduledAt)) continue;
    if (steps.some((step) => step.scheduledAt)) {
      pending.push({
        id: booking.id,
        reason: "Some package meetings already have a scheduled time",
      });
      continue;
    }

    try {
      const planned = await prisma.$transaction(async (tx) =>
        assignPackageMeetings({
          specialistId: booking.specialistId,
          firstStart: booking.scheduledAt,
          steps: steps.map((step) => ({
            id: step.packageStepId,
            durationMin: step.packageStep.durationMin,
          })),
          tx,
          ignorePackageBookingId: booking.id,
        }),
      );

      for (const meeting of planned) {
        const step = steps.find((item) => item.packageStepId === meeting.packageStepId);
        if (!step) continue;
        await prisma.packageBookingStep.update({
          where: { id: step.id },
          data: {
            scheduledAt: meeting.scheduledAt,
            status:
              step.status === "COMPLETED" || step.status === "SKIPPED"
                ? step.status
                : booking.status === "COMPLETED"
                  ? "COMPLETED"
                  : "SCHEDULED",
          },
        });
        filled += 1;
      }
    } catch (error) {
      pending.push({
        id: booking.id,
        reason:
          error instanceof Error
            ? error.message
            : "Could not place every package meeting without overlapping another booking",
      });
    }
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

const executedDirectly = process.argv[1]
  ? path.basename(process.argv[1]).includes("backfill")
  : false;

if (executedDirectly) {
  main()
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
