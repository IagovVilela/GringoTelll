import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canUseCheckout, checkoutIsTest, isStripeTestMode } from "../src/lib/demo";
import { APP_CONFIG } from "../src/lib/config";
import { BROWSER_NAVIGATION_EVENTS } from "../src/lib/analytics";
import { getActiveCancellationPolicy, PROPOSAL_POLICY_VERSION } from "../src/lib/policy";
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

describe("unpublished cancellation proposal", () => {
  it("stores the proposal without publishing it", async (t) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      t.skip("database unavailable");
      return;
    }
    const policy = await getActiveCancellationPolicy();
    assert.equal(policy.isPublished, false);
    const proposal = await prisma.cancellationPolicy.findUnique({
      where: { version: PROPOSAL_POLICY_VERSION },
    });
    assert.ok(proposal);
    assert.equal(proposal?.isPublished, false);
    assert.equal(proposal?.fullRefundHours, 24);
    assert.equal(proposal?.partialRefundPct, 50);
    assert.equal(proposal?.cdcWithdrawalDays, 7);
  });
});
