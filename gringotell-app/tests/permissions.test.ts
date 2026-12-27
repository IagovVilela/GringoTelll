import assert from "node:assert/strict";
import { describe, it } from "node:test";

function canAcceptBooking(role: string, isOwnerSpecialist: boolean) {
  return role === "ADMIN" || (role === "SPECIALIST" && isOwnerSpecialist);
}

function canPayBooking(role: string, isClient: boolean) {
  return role === "FOREIGNER" && isClient;
}

function canReadPrivateDocument(role: string, isOwner: boolean) {
  return role === "ADMIN" || isOwner;
}

describe("role permissions", () => {
  it("lets only the assigned specialist or admin accept", () => {
    assert.equal(canAcceptBooking("SPECIALIST", true), true);
    assert.equal(canAcceptBooking("SPECIALIST", false), false);
    assert.equal(canAcceptBooking("FOREIGNER", false), false);
    assert.equal(canAcceptBooking("ADMIN", false), true);
  });

  it("lets only the booking client pay", () => {
    assert.equal(canPayBooking("FOREIGNER", true), true);
    assert.equal(canPayBooking("FOREIGNER", false), false);
    assert.equal(canPayBooking("SPECIALIST", false), false);
  });

  it("keeps identity documents private", () => {
    assert.equal(canReadPrivateDocument("ADMIN", false), true);
    assert.equal(canReadPrivateDocument("SPECIALIST", true), true);
    assert.equal(canReadPrivateDocument("FOREIGNER", false), false);
  });
});
