import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canUseCheckout, checkoutIsTest, isStripeTestMode } from "../src/lib/demo";
import { APP_CONFIG } from "../src/lib/config";
import { BROWSER_NAVIGATION_EVENTS } from "../src/lib/analytics";
import { getActiveCancellationPolicy, PUBLISHED_POLICY_VERSION } from "../src/lib/policy";
import { quoteRefund } from "../src/lib/refunds";
import { prisma } from "../src/lib/prisma";

const env = process.env as Record<string, string | undefined>;

describe("checkout hold and test gating", () => {
  it("holds checkout for 30 minutes and keeps 20% commission", () => {
    assert.equal(APP_CONFIG.checkoutHoldMinutes, 30);
    assert.equal(APP_CONFIG.platformFeePercent, 20);
  });

  it("restricts production Stripe test checkout to authorized accounts", () => {
    const previousNode = env.NODE_ENV;
    const previousSecret = env.STRIPE_SECRET_KEY;
    const previousPub = env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    const previousAllowed = env.STRIPE_TEST_ALLOWED_EMAILS;
    const previousDemo = env.DEMO_MODE;
    env.NODE_ENV = "production";
    env.DEMO_MODE = "false";
    env.STRIPE_SECRET_KEY = "sk_test_example";
    env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_example";
    env.STRIPE_TEST_ALLOWED_EMAILS = "qa@gringotell.com";
    try {
      assert.equal(isStripeTestMode(), true);
      assert.equal(checkoutIsTest(), true);
      assert.equal(canUseCheckout({ email: "qa@gringotell.com" }), true);
      assert.equal(canUseCheckout({ email: "visitor@example.com" }), false);
    } finally {
      env.NODE_ENV = previousNode;
      env.STRIPE_SECRET_KEY = previousSecret;
      env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = previousPub;
      env.STRIPE_TEST_ALLOWED_EMAILS = previousAllowed;
      env.DEMO_MODE = previousDemo;
    }
  });

  it("accepts only navigation events from the browser", () => {
    assert.equal(BROWSER_NAVIGATION_EVENTS.has("playbook_view"), true);
    assert.equal(BROWSER_NAVIGATION_EVENTS.has("booking_paid"), false);
    assert.equal(BROWSER_NAVIGATION_EVENTS.has("payout_released"), false);
  });
});

describe("published cancellation policy", () => {
  it("publishes the approved Rio pilot rules", async (t) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      t.skip("database unavailable");
      return;
    }
    const policy = await getActiveCancellationPolicy();
    assert.equal(policy.isPublished, true);
    assert.equal(policy.version, PUBLISHED_POLICY_VERSION);
    assert.equal(policy.fullRefundHours, 24);
    assert.equal(policy.partialRefundPct, 50);
    assert.equal(policy.cdcWithdrawalDays, 7);
  });

  it("quotes full, partial, specialist, and no-show refunds", async (t) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      t.skip("database unavailable");
      return;
    }
    const scheduledAt = new Date("2026-12-30T12:00:00.000Z");
    const paidAt = new Date("2026-12-20T12:00:00.000Z");
    const full = await quoteRefund({
      totalCents: 20000,
      scheduledAt,
      paidAt,
      createdAt: paidAt,
      status: "CONFIRMED",
      actor: "client",
      now: new Date("2026-12-28T12:00:00.000Z"),
    });
    const partial = await quoteRefund({
      totalCents: 20000,
      scheduledAt,
      paidAt,
      createdAt: paidAt,
      status: "CONFIRMED",
      actor: "client",
      now: new Date("2026-12-30T00:00:00.000Z"),
    });
    const specialist = await quoteRefund({
      totalCents: 20000,
      scheduledAt,
      paidAt,
      createdAt: paidAt,
      status: "CONFIRMED",
      actor: "specialist",
      now: new Date("2026-12-30T00:00:00.000Z"),
    });
    const noShow = await quoteRefund({
      totalCents: 20000,
      scheduledAt,
      paidAt,
      createdAt: paidAt,
      status: "CONFIRMED",
      actor: "admin",
      clientNoShow: true,
      now: new Date("2026-12-30T13:00:00.000Z"),
    });
    assert.equal(full.refundPct, 100);
    assert.equal(partial.refundPct, 50);
    assert.equal(specialist.refundPct, 100);
    assert.equal(noShow.refundPct, 0);
  });
});
