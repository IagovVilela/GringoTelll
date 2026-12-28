import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkoutView } from "../src/lib/checkout-view";
import { arrivalMilestones, isEnvironmentChange, isTaskBlocked, stepStates } from "../src/lib/route";

describe("route milestones", () => {
  it("makes the first unfinished step the current one", () => {
    assert.deepEqual(stepStates([true, false, false]), ["done", "current", "pending"]);
    assert.deepEqual(stepStates([false, true]), ["current", "done"]);
    assert.deepEqual(stepStates([true, true]), ["done", "done"]);
  });

  it("holds the bank only while a chosen CPF is unfinished", () => {
    const cpf = { key: "cpf", completed: false };
    const bank = { key: "bank", completed: false };
    assert.equal(isTaskBlocked(bank, [cpf, bank]), true);
    assert.equal(isTaskBlocked(bank, [{ ...cpf, completed: true }, bank]), false);
    assert.equal(isTaskBlocked(bank, [bank]), false);
    assert.equal(isTaskBlocked({ ...bank, completed: true }, [cpf, bank]), false);
  });

  it("shows only the milestones the visitor chose", () => {
    const milestones = arrivalMilestones(
      [
        { key: "sim", completed: true },
        { key: "cpf", completed: false },
        { key: "bank", completed: false },
      ],
      "en",
    );
    assert.deepEqual(
      milestones.map(({ id, state }) => [id, state]),
      [
        ["arrival", "done"],
        ["cpf", "current"],
        ["bank", "blocked"],
      ],
    );
  });
});

describe("brand transition", () => {
  it("runs only between environments", () => {
    assert.equal(isEnvironmentChange("/", "/packages"), true);
    assert.equal(isEnvironmentChange("/packages", "/packages/first-3-days"), true);
    assert.equal(isEnvironmentChange("/packages/first-3-days", "/checkout/package/1"), true);
    assert.equal(isEnvironmentChange("/login", "/bookings"), true);
  });

  it("stays out of filters, tabs and the work areas", () => {
    assert.equal(isEnvironmentChange("/services", "/services"), false);
    assert.equal(isEnvironmentChange("/bookings", "/bookings"), false);
    assert.equal(isEnvironmentChange("/login", "/admin"), false);
    assert.equal(isEnvironmentChange("/specialist", "/bookings"), false);
  });
});

describe("checkout view", () => {
  it("never calls an expired hold a payment", () => {
    assert.equal(checkoutView({ status: "CANCELLED", paymentStatus: "FAILED", holdActive: false }), "expired");
    assert.equal(checkoutView({ status: "HOLDING", paymentStatus: "PENDING", holdActive: false }), "expired");
  });

  it("separates paying, confirmed, refunded and waiting for a refund", () => {
    assert.equal(checkoutView({ status: "HOLDING", paymentStatus: "PENDING", holdActive: true }), "pay");
    assert.equal(checkoutView({ status: "PENDING", paymentStatus: "PAID", holdActive: false }), "confirmed");
    assert.equal(checkoutView({ status: "CANCELLED", paymentStatus: "REFUNDED", holdActive: false }), "cancelled");
    assert.equal(checkoutView({ status: "CANCELLED", paymentStatus: "PAID", holdActive: false }), "refundReview");
  });
});
