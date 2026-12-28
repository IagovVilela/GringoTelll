import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { PrismaClient } from "@prisma/client";
import { reconcileSpecialistVerification } from "../prisma/demo-verification";
import { confirmBookingPayment } from "../src/lib/checkout";
import { ensureBookingPayout } from "../src/lib/payouts";
import { refundBlockReason } from "../src/lib/refunds";
import { readPrivateDocument } from "../src/lib/storage";
import { listAvailableSlots } from "../src/lib/scheduling";

const prisma = new PrismaClient();

async function dbReady() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

describe("ops fixes after 1ff9c1f", () => {
  it("keeps a pending specialist pending after verification reconcile", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }
    const ana = await prisma.user.findUnique({
      where: { email: "ana@example.com" },
      include: { specialistProfile: true },
    });
    if (!ana?.specialistProfile) {
      t.skip("ana unavailable");
      return;
    }

    const previous = ana.specialistProfile.verificationStatus;
    await prisma.specialistProfile.update({
      where: { id: ana.specialistProfile.id },
      data: {
        verificationStatus: "PENDING",
        verifiedAt: null,
        idVerifiedAt: null,
        videoVerifiedAt: null,
      },
    });

    process.env.DEMO_MODE = "true";
    await reconcileSpecialistVerification(prisma);

    const afterReconcile = await prisma.specialistProfile.findUnique({
      where: { id: ana.specialistProfile.id },
    });
    assert.equal(afterReconcile?.verificationStatus, "PENDING");

    await prisma.specialistProfile.update({
      where: { id: ana.specialistProfile.id },
      data: { verificationStatus: previous },
    });
  });

  it("returns null when an identity document file is missing", async () => {
    const missing = await readPrivateDocument("storage/verification/missing-user/missing.png");
    assert.equal(missing, null);
  });

  it("rejects refunds that are unpaid or already refunded", () => {
    assert.equal(refundBlockReason("PENDING"), "Only paid or authorized bookings can be refunded");
    assert.equal(refundBlockReason("REFUNDED"), "Booking is already refunded");
    assert.equal(refundBlockReason("PAID"), null);
    assert.equal(refundBlockReason("AUTHORIZED"), null);
  });

  it("makes old non-hold bookings visible and leaves unpaid holds hidden", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }
    const specialist = await prisma.specialistProfile.findFirst({
      where: {
        verificationStatus: "APPROVED",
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

    const oldBooking = await prisma.booking.create({
      data: {
        clientId: client.id,
        specialistId: specialist.id,
        serviceId: specialist.services[0].id,
        scheduledAt: new Date(Date.now() + 21 * 24 * 60 * 60_000),
        status: "CONFIRMED",
        paymentStatus: "PAID",
        totalCents: specialist.services[0].priceCents,
        platformFeeCents: Math.round(specialist.services[0].priceCents * 0.2),
        isDemo: true,
      },
    });
    const hold = await prisma.booking.create({
      data: {
        clientId: client.id,
        specialistId: specialist.id,
        serviceId: specialist.services[0].id,
        scheduledAt: new Date(Date.now() + 22 * 24 * 60 * 60_000),
        status: "HOLDING",
        paymentStatus: "PENDING",
        holdExpiresAt: new Date(Date.now() + 30 * 60_000),
        totalCents: specialist.services[0].priceCents,
        platformFeeCents: Math.round(specialist.services[0].priceCents * 0.2),
        isDemo: true,
      },
    });

    await prisma.$executeRaw`
      UPDATE "Booking"
      SET "requestSentAt" = "createdAt"
      WHERE "requestSentAt" IS NULL
        AND "status" <> 'HOLDING'
        AND id = ${oldBooking.id}
    `;

    const visible = await prisma.booking.findFirst({
      where: { id: oldBooking.id, requestSentAt: { not: null } },
    });
    const hidden = await prisma.booking.findFirst({
      where: { id: hold.id, requestSentAt: null, status: "HOLDING" },
    });
    assert.ok(visible);
    assert.ok(hidden);

    await prisma.booking.deleteMany({ where: { id: { in: [oldBooking.id, hold.id] } } });
  });

  it("records payment after hold expiry when the slot is still free", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }
    const specialist = await prisma.specialistProfile.findFirst({
      where: {
        verificationStatus: "APPROVED",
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
    if (slots.length === 0) {
      t.skip("no slots");
      return;
    }

    const booking = await prisma.booking.create({
      data: {
        clientId: client.id,
        specialistId: specialist.id,
        serviceId: specialist.services[0].id,
        scheduledAt: slots[slots.length - 1],
        status: "CANCELLED",
        paymentStatus: "FAILED",
        holdExpiresAt: null,
        totalCents: specialist.services[0].priceCents,
        platformFeeCents: Math.round(specialist.services[0].priceCents * 0.2),
        isDemo: true,
      },
    });

    const confirmed = await confirmBookingPayment({
      kind: "booking",
      id: booking.id,
      method: "DEMO_PIX",
      paymentStatus: "PAID",
      demo: true,
    });
    assert.equal(confirmed.paymentStatus, "PAID");
    assert.ok(confirmed.requestSentAt);
    assert.equal(confirmed.status, "PENDING");

    await prisma.booking.delete({ where: { id: booking.id } });
  });

  it("releases payout immediately after client completion when there is no dispute", async (t) => {
    if (!(await dbReady())) {
      t.skip("database unavailable");
      return;
    }
    const specialist = await prisma.specialistProfile.findFirst({
      where: { services: { some: { catalogStatus: "ACTIVE" } } },
      include: { services: { take: 1 } },
    });
    const client = await prisma.user.findFirst({ where: { role: "FOREIGNER" } });
    if (!specialist || !client || !specialist.services[0]) {
      t.skip("seed data unavailable");
      return;
    }

    const booking = await prisma.booking.create({
      data: {
        clientId: client.id,
        specialistId: specialist.id,
        serviceId: specialist.services[0].id,
        scheduledAt: new Date(Date.now() - 2 * 24 * 60 * 60_000),
        status: "COMPLETED",
        paymentStatus: "PAID",
        requestSentAt: new Date(),
        clientConfirmedCompletionAt: new Date(),
        totalCents: 10000,
        platformFeeCents: 2000,
        isDemo: false,
        isTest: false,
      },
    });

    const before = Date.now();
    const payout = await ensureBookingPayout({ bookingId: booking.id, immediate: true });
    assert.ok(payout);
    assert.equal(payout?.amountCents, 8000);
    assert.ok(payout?.eligibleAt);
    assert.ok((payout?.eligibleAt?.getTime() ?? 0) <= Date.now() + 1000);
    assert.ok((payout?.eligibleAt?.getTime() ?? 0) >= before - 1000);

    await prisma.payout.deleteMany({ where: { bookingId: booking.id } });
    await prisma.booking.delete({ where: { id: booking.id } });
  });
});

after(async () => {
  await prisma.$disconnect();
});
