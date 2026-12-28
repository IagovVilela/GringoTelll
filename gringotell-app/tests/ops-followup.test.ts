import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { PrismaClient } from "@prisma/client";
import { backfillPackageStepSchedules } from "../prisma/backfill";
import { confirmBookingPayment, packageMeetingsAreFree } from "../src/lib/checkout";
import { reporterOwnsTarget, resolveReportTarget } from "../src/lib/reports";
import { assignPackageMeetings, listAvailableSlots, listPackageStartSlots } from "../src/lib/scheduling";
import { readPrivateDocument, savePrivateDocument } from "../src/lib/storage";

const prisma = new PrismaClient();

async function dbReady() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

describe("ops follow-up after 68e9ecc", () => {
  it("reads identity documents from persistent STORAGE_DIR and returns null when missing", async () => {
    const previous = process.env.STORAGE_DIR;
    const dir = await mkdtemp(path.join(os.tmpdir(), "gringotell-docs-"));
    process.env.STORAGE_DIR = dir;
    try {
      const stored = await savePrivateDocument("persist-user", "id.png", Buffer.from("demo-id"));
      const found = await readPrivateDocument(stored);
      const missing = await readPrivateDocument("storage/verification/persist-user/missing.png");
      assert.equal(found?.toString(), "demo-id");
      assert.equal(missing, null);
    } finally {
      process.env.STORAGE_DIR = previous;
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("fills old package meetings on the next free slot without overlapping", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }
    const pkg = await prisma.package.findUnique({
      where: { slug: "first-3-days" },
      include: { steps: { orderBy: { sortOrder: "asc" } } },
    });
    const specialist = await prisma.specialistProfile.findFirst({
      where: {
        verificationStatus: "APPROVED",
        availabilityRules: { some: {} },
        services: { some: { catalogStatus: "ACTIVE", isActive: true } },
      },
      include: { services: { where: { catalogStatus: "ACTIVE", isActive: true }, take: 1 } },
    });
    const client = await prisma.user.findFirst({ where: { role: "FOREIGNER" } });
    if (!pkg || !specialist || !client || !specialist.services[0] || pkg.steps.length < 2) {
      t.skip("seed data unavailable");
      return;
    }

    const starts = await listPackageStartSlots({
      specialistId: specialist.id,
      steps: pkg.steps.map((step) => ({ id: step.id, durationMin: step.durationMin })),
      from: new Date(Date.now() + 10 * 24 * 60 * 60_000),
    });
    if (starts.length === 0) {
      t.skip("no package slots");
      return;
    }

    const firstStart = starts[starts.length - 1];
    const booking = await prisma.packageBooking.create({
      data: {
        clientId: client.id,
        specialistId: specialist.id,
        packageId: pkg.id,
        scheduledAt: firstStart,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        requestSentAt: new Date(),
        totalCents: pkg.priceCents,
        platformFeeCents: Math.round(pkg.priceCents * 0.2),
        isDemo: true,
        steps: {
          create: pkg.steps.map((step) => ({
            packageStepId: step.id,
            status: "PENDING",
          })),
        },
      },
      include: { steps: { include: { packageStep: true } } },
    });

    const blockerStart = new Date(firstStart.getTime() + pkg.steps[0].durationMin * 60_000);
    const blocker = await prisma.booking.create({
      data: {
        clientId: client.id,
        specialistId: specialist.id,
        serviceId: specialist.services[0].id,
        scheduledAt: blockerStart,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        requestSentAt: new Date(),
        totalCents: specialist.services[0].priceCents,
        platformFeeCents: Math.round(specialist.services[0].priceCents * 0.2),
        isDemo: true,
      },
    });

    const result = await backfillPackageStepSchedules([booking.id]);
    const filled = await prisma.packageBookingStep.findMany({
      where: { packageBookingId: booking.id },
      include: { packageStep: true },
      orderBy: { packageStep: { sortOrder: "asc" } },
    });

    assert.ok(filled.every((step) => step.scheduledAt));
    assert.equal(filled[0]?.scheduledAt?.toISOString(), firstStart.toISOString());
    assert.notEqual(filled[1]?.scheduledAt?.toISOString(), blockerStart.toISOString());
    assert.ok(result.filled >= filled.length);

    await prisma.booking.delete({ where: { id: blocker.id } });
    await prisma.packageBooking.delete({ where: { id: booking.id } });
  });

  it("accepts a package booking id in a report owned by the client", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }
    const pkg = await prisma.package.findFirst({ include: { steps: true } });
    const specialist = await prisma.specialistProfile.findFirst({
      where: { verificationStatus: "APPROVED" },
    });
    const client = await prisma.user.findFirst({ where: { role: "FOREIGNER" } });
    const stranger = await prisma.user.findFirst({
      where: { role: "FOREIGNER", id: { not: client?.id } },
    });
    if (!pkg || !specialist || !client) {
      t.skip("seed data unavailable");
      return;
    }

    const booking = await prisma.packageBooking.create({
      data: {
        clientId: client.id,
        specialistId: specialist.id,
        packageId: pkg.id,
        scheduledAt: new Date(Date.now() + 12 * 24 * 60 * 60_000),
        status: "PENDING",
        paymentStatus: "PAID",
        requestSentAt: new Date(),
        totalCents: pkg.priceCents,
        platformFeeCents: Math.round(pkg.priceCents * 0.2),
        isDemo: true,
      },
    });

    const target = await resolveReportTarget(booking.id);
    assert.equal(target?.kind, "package");
    assert.equal(reporterOwnsTarget(client, target!), true);
    if (stranger) {
      assert.equal(reporterOwnsTarget(stranger, target!), false);
    }

    const report = await prisma.report.create({
      data: {
        reporterId: client.id,
        specialistId: specialist.id,
        packageBookingId: booking.id,
        reason: "Package issue",
        description: "Need review",
      },
    });
    assert.equal(report.packageBookingId, booking.id);
    assert.equal(report.bookingId, null);

    await prisma.report.delete({ where: { id: report.id } });
    await prisma.packageBooking.delete({ where: { id: booking.id } });
  });

  it("checks each package meeting on late payment instead of one summed block", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }
    const pkg = await prisma.package.findUnique({
      where: { slug: "first-3-days" },
      include: { steps: { orderBy: { sortOrder: "asc" } } },
    });
    const specialist = await prisma.specialistProfile.findFirst({
      where: {
        verificationStatus: "APPROVED",
        availabilityRules: { some: {} },
        services: { some: { catalogStatus: "ACTIVE", isActive: true } },
      },
      include: { services: { where: { catalogStatus: "ACTIVE", isActive: true }, take: 1 } },
    });
    const client = await prisma.user.findFirst({ where: { role: "FOREIGNER" } });
    if (!pkg || !specialist || !client || !specialist.services[0] || pkg.steps.length < 2) {
      t.skip("seed data unavailable");
      return;
    }

    const starts = await listPackageStartSlots({
      specialistId: specialist.id,
      steps: pkg.steps.map((step) => ({ id: step.id, durationMin: step.durationMin })),
      from: new Date(Date.now() + 14 * 24 * 60 * 60_000),
    });
    if (starts.length === 0) {
      t.skip("no package slots");
      return;
    }

    const firstStart = starts[0];
    const meetings = await prisma.$transaction((tx) =>
      assignPackageMeetings({
        specialistId: specialist.id,
        firstStart,
        steps: pkg.steps.map((step) => ({ id: step.id, durationMin: step.durationMin })),
        tx,
      }),
    );

    const booking = await prisma.packageBooking.create({
      data: {
        clientId: client.id,
        specialistId: specialist.id,
        packageId: pkg.id,
        scheduledAt: firstStart,
        status: "CANCELLED",
        paymentStatus: "FAILED",
        totalCents: pkg.priceCents,
        platformFeeCents: Math.round(pkg.priceCents * 0.2),
        isDemo: true,
        steps: {
          create: meetings.map((meeting) => ({
            packageStepId: meeting.packageStepId,
            scheduledAt: meeting.scheduledAt,
            status: "SCHEDULED",
          })),
        },
      },
      include: {
        package: { include: { steps: true } },
        steps: { include: { packageStep: true } },
      },
    });

    const gapStart = new Date(firstStart.getTime() + pkg.steps[0].durationMin * 60_000);
    const secondMeeting = meetings[1];
    const gapSlots = await listAvailableSlots({
      specialistId: specialist.id,
      durationMin: 30,
      from: gapStart,
    });
    const gapIsBetweenMeetings =
      secondMeeting &&
      gapStart < secondMeeting.scheduledAt &&
      gapSlots.some((slot) => slot.getTime() === gapStart.getTime());

    let gapBookingId: string | null = null;
    if (gapIsBetweenMeetings) {
      const gapBooking = await prisma.booking.create({
        data: {
          clientId: client.id,
          specialistId: specialist.id,
          serviceId: specialist.services[0].id,
          scheduledAt: gapStart,
          status: "CONFIRMED",
          paymentStatus: "PAID",
          requestSentAt: new Date(),
          totalCents: specialist.services[0].priceCents,
          platformFeeCents: Math.round(specialist.services[0].priceCents * 0.2),
          isDemo: true,
        },
      });
      gapBookingId = gapBooking.id;
      const stillFree = await packageMeetingsAreFree(booking);
      assert.equal(stillFree, true);
    }

    const confirmed = await confirmBookingPayment({
      kind: "package",
      id: booking.id,
      method: "DEMO_PIX",
      paymentStatus: "PAID",
      demo: true,
    });
    assert.equal(confirmed.status, "PENDING");
    assert.ok(confirmed.requestSentAt);

    if (gapBookingId) {
      await prisma.booking.delete({ where: { id: gapBookingId } });
    }
    await prisma.packageBooking.delete({ where: { id: booking.id } });
  });
});

after(async () => {
  await prisma.$disconnect();
});
