import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canCreateBookings, isDemoMode } from "../src/lib/demo";

const env = process.env as Record<string, string | undefined>;

describe("demo and payment gating", () => {
  it("enables demo mode locally when Stripe keys are empty", () => {
    const previousNode = env.NODE_ENV;
    const previousDemo = env.DEMO_MODE;
    const previousSecret = env.STRIPE_SECRET_KEY;
    const previousPub = env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    env.NODE_ENV = "development";
    env.DEMO_MODE = "false";
    env.STRIPE_SECRET_KEY = "";
    env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "";
    try {
      assert.equal(isDemoMode(), true);
      assert.equal(canCreateBookings(), true);
    } finally {
      env.NODE_ENV = previousNode;
      env.DEMO_MODE = previousDemo;
      env.STRIPE_SECRET_KEY = previousSecret;
      env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = previousPub;
    }
  });

  it("blocks bookings in production without Stripe or demo flag", () => {
    const previousNode = env.NODE_ENV;
    const previousDemo = env.DEMO_MODE;
    const previousSecret = env.STRIPE_SECRET_KEY;
    const previousPub = env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    env.NODE_ENV = "production";
    env.DEMO_MODE = "false";
    env.STRIPE_SECRET_KEY = "";
    env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "";
    try {
      assert.equal(isDemoMode(), false);
      assert.equal(canCreateBookings(), false);
    } finally {
      env.NODE_ENV = previousNode;
      env.DEMO_MODE = previousDemo;
      env.STRIPE_SECRET_KEY = previousSecret;
      env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = previousPub;
    }
  });
});
