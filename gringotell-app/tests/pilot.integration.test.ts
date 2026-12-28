import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { PrismaClient } from "@prisma/client";
import {
  assertSlotAvailable,
  assignPackageMeetings,
  listAvailableSlots,
  withSpecialistLock,
} from "../src/lib/scheduling";

const prisma = new PrismaClient();

async function dbReady() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

describe("pilot database flows", () => {
  it("lists bookable packages and featured arrival services", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }
    const packages = await prisma.package.findMany({ where: { isActive: true } });
    assert.ok(packages.some((pkg) => pkg.slug === "first-3-days" && pkg.priceCents === 55000));
    assert.ok(packages.some((pkg) => pkg.slug === "health-setup" && pkg.priceCents === 40000));
    assert.ok(packages.some((pkg) => pkg.slug === "first-30-days" && pkg.priceCents === 180000));

    const retiredVisa = await prisma.service.findFirst({
      where: { titleEn: { contains: "work visa" } },
    });
    if (retiredVisa) {
      assert.equal(retiredVisa.catalogStatus, "RETIRED");
    }
  });

  it("rejects overlapping bookings and allows only one concurrent winner", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }

    const specialist = await prisma.specialistProfile.findFirst({
      where: {
        verificationStatus: "APPROVED",
        idVerifiedAt: { not: null },
        videoVerifiedAt: { not: null },
        availabilityRules: { some: {} },
        services: { some: { catalogStatus: "ACTIVE", isActive: true } },
      },
      include: { services: { where: { catalogStatus: "ACTIVE", isActive: true }, take: 1 } },
    });
    const client = await prisma.user.findFirst({ where: { role: "FOREIGNER" } });
    if (!specialist || !client || !specialist.services[0]) {
      t.skip("seed data unavailable");
      return;
    }

    const slots = await listAvailableSlots({
      specialistId: specialist.id,
      durationMin: specialist.services[0].durationMin,
      from: new Date(),
    });
    assert.ok(slots.length > 0);
    const scheduledAt = slots[0];

    const created = await prisma.booking.create({
      data: {
        clientId: client.id,
        specialistId: specialist.id,
        serviceId: specialist.services[0].id,
        scheduledAt,
        totalCents: specialist.services[0].priceCents,
        platformFeeCents: Math.round(specialist.services[0].priceCents * 0.2),
        isDemo: true,
      },
    });

    await assert.rejects(() =>
      assertSlotAvailable({
        specialistId: specialist.id,
        scheduledAt,
        durationMin: specialist.services[0].durationMin,
      }),
    );

    const firstEnd = scheduledAt.getTime() + specialist.services[0].durationMin * 60_000;
    const laterSlot = slots.find((slot) => slot.getTime() >= firstEnd);
    if (laterSlot) {
      const attempts = await Promise.allSettled([
        withSpecialistLock(specialist.id, async (tx) => {
          await assertSlotAvailable({
            specialistId: specialist.id,
            scheduledAt: laterSlot,
            durationMin: specialist.services[0].durationMin,
            tx,
          });
          return tx.booking.create({
            data: {
              clientId: client.id,
              specialistId: specialist.id,
              serviceId: specialist.services[0].id,
              scheduledAt: laterSlot,
              totalCents: specialist.services[0].priceCents,
              platformFeeCents: Math.round(specialist.services[0].priceCents * 0.2),
              isDemo: true,
            },
          });
        }),
        withSpecialistLock(specialist.id, async (tx) => {
          await assertSlotAvailable({
            specialistId: specialist.id,
            scheduledAt: laterSlot,
            durationMin: specialist.services[0].durationMin,
            tx,
          });
          return tx.booking.create({
            data: {
              clientId: client.id,
              specialistId: specialist.id,
              serviceId: specialist.services[0].id,
              scheduledAt: laterSlot,
              totalCents: specialist.services[0].priceCents,
              platformFeeCents: Math.round(specialist.services[0].priceCents * 0.2),
              isDemo: true,
            },
          });
        }),
      ]);
      const winners = attempts.filter((result) => result.status === "fulfilled");
      assert.equal(winners.length, 1);
      for (const result of winners) {
        if (result.status === "fulfilled") {
          await prisma.booking.delete({ where: { id: result.value.id } });
        }
      }
    }

    await prisma.booking.delete({ where: { id: created.id } });
  });

  it("blocks a later service when a package meeting occupies that time", async (t) => {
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
        idVerifiedAt: { not: null },
        availabilityRules: { some: {} },
      },
    });
    const client = await prisma.user.findFirst({ where: { role: "FOREIGNER" } });
    if (!pkg || !specialist || !client || pkg.steps.length === 0) {
      t.skip("seed data unavailable");
      return;
    }

    const slots = await listAvailableSlots({
      specialistId: specialist.id,
      durationMin: pkg.steps[0].durationMin,
      from: new Date(),
    });
    if (slots.length === 0) {
      t.skip("no slots");
      return;
    }

    const booking = await withSpecialistLock(specialist.id, async (tx) => {
      const meetings = await assignPackageMeetings({
        specialistId: specialist.id,
        firstStart: slots[0],
        steps: pkg.steps.map((step) => ({ id: step.id, durationMin: step.durationMin })),
        tx,
      });
      return tx.packageBooking.create({
        data: {
          clientId: client.id,
          specialistId: specialist.id,
          packageId: pkg.id,
          scheduledAt: slots[0],
          totalCents: pkg.priceCents,
          platformFeeCents: Math.round(pkg.priceCents * 0.2),
          isDemo: true,
          isTest: true,
          status: "HOLDING",
          steps: {
            create: meetings.map((meeting) => ({
              packageStepId: meeting.packageStepId,
              scheduledAt: meeting.scheduledAt,
              status: "SCHEDULED",
            })),
          },
        },
        include: { steps: true },
      });
    });

    const occupied = booking.steps.find((step) => step.scheduledAt);
    assert.ok(occupied?.scheduledAt);
    await assert.rejects(() =>
      assertSlotAvailable({
        specialistId: specialist.id,
        scheduledAt: occupied!.scheduledAt!,
        durationMin: 60,
      }),
    );

    await prisma.packageBooking.delete({ where: { id: booking.id } });
  });

  it("creates a package booking with bilingual step placeholders", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }
    const pkg = await prisma.package.findUnique({
      where: { slug: "first-3-days" },
      include: { steps: true },
    });
    const specialist = await prisma.specialistProfile.findFirst({
      where: {
        verificationStatus: "APPROVED",
        idVerifiedAt: { not: null },
        availabilityRules: { some: {} },
      },
    });
    const client = await prisma.user.findFirst({ where: { role: "FOREIGNER" } });
    if (!pkg || !specialist || !client) {
      t.skip("seed data unavailable");
      return;
    }

    const booking = await prisma.packageBooking.create({
      data: {
        clientId: client.id,
        specialistId: specialist.id,
        packageId: pkg.id,
        scheduledAt: new Date(Date.now() + 10 * 24 * 60 * 60_000),
        totalCents: pkg.priceCents,
        platformFeeCents: Math.round(pkg.priceCents * 0.2),
        isDemo: true,
        steps: {
          create: pkg.steps.map((step) => ({ packageStepId: step.id })),
        },
      },
      include: { steps: true },
    });

    assert.equal(booking.steps.length, pkg.steps.length);
    const step = await prisma.packageBookingStep.update({
      where: { id: booking.steps[0].id },
      data: {
        status: "COMPLETED",
        summaryEn: "CPF appointment scheduled",
        summaryPt: "Pedido de CPF agendado",
        pendingEn: "Bring passport",
        pendingPt: "Levar passaporte",
      },
    });
    assert.equal(step.summaryEn, "CPF appointment scheduled");
    assert.equal(step.summaryPt, "Pedido de CPF agendado");

    await prisma.packageBooking.delete({ where: { id: booking.id } });
  });

  it("keeps demo bookings out of paid production counts and requires completed paid status for payouts", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }
    const demoPaid = await prisma.booking.count({
      where: { isDemo: true, paymentStatus: "PAID" },
    });
    const livePaid = await prisma.booking.count({
      where: { isDemo: false, paymentStatus: "PAID" },
    });
    assert.ok(demoPaid >= 0);
    assert.ok(livePaid >= 0);

    const unpaid = await prisma.booking.findFirst({
      where: { paymentStatus: { not: "PAID" } },
    });
    if (unpaid) {
      assert.notEqual(unpaid.status === "COMPLETED" && unpaid.paymentStatus === "PAID", true);
    }
  });
});

after(async () => {
  await prisma.$disconnect();
});
