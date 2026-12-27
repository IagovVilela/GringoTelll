import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { intervalsOverlap } from "../src/lib/scheduling";
import { calculateFees } from "../src/lib/stripe";
import { tasksForAnswers } from "../src/lib/arrival";

describe("scheduling overlap", () => {
  it("detects overlapping intervals", () => {
    const a = { start: new Date("2026-12-28T12:00:00Z"), end: new Date("2026-12-28T13:00:00Z") };
    const b = { start: new Date("2026-12-28T12:30:00Z"), end: new Date("2026-12-28T13:30:00Z") };
    assert.equal(intervalsOverlap(a, b), true);
  });

  it("allows adjacent intervals", () => {
    const a = { start: new Date("2026-12-28T12:00:00Z"), end: new Date("2026-12-28T13:00:00Z") };
    const b = { start: new Date("2026-12-28T13:00:00Z"), end: new Date("2026-12-28T14:00:00Z") };
    assert.equal(intervalsOverlap(a, b), false);
  });
});

describe("fees and arrival tasks", () => {
  it("keeps 20% commission", () => {
    const fees = calculateFees(55000);
    assert.equal(fees.platformFeeCents, 11000);
    assert.equal(fees.specialistNetCents, 44000);
  });

  it("builds selected arrival tasks", () => {
    const tasks = tasksForAnswers(["cpf", "sim"]);
    assert.deepEqual(
      tasks.map((task) => task.key),
      ["cpf", "sim"],
    );
  });
});
