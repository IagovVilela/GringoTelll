import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isFullyVerified,
  isSpecialistBookable,
  verificationWriteForStatus,
} from "../src/lib/verification";

describe("specialist verification", () => {
  it("rejects approved specialists without private identity and video", () => {
    const profile = {
      verificationStatus: "APPROVED" as const,
      operationalStatus: "ACTIVE" as const,
      idDocumentPath: null,
      idDocumentUrl: "/demo/sample-rg.svg",
      videoIntroUrl: null,
      idVerifiedAt: null,
      videoVerifiedAt: null,
      availabilityRules: [{}],
    };
    assert.equal(isFullyVerified(profile), false);
    assert.equal(isSpecialistBookable(profile), false);
  });

  it("allows booking only after identity and video verification", () => {
    const profile = {
      verificationStatus: "APPROVED" as const,
      operationalStatus: "ACTIVE" as const,
      idDocumentPath: "storage/verification/user/demo-id.png",
      idDocumentUrl: null,
      videoIntroUrl: "https://example.com/intro.mp4",
      idVerifiedAt: new Date(),
      videoVerifiedAt: new Date(),
      availabilityRules: [{}],
    };
    assert.equal(isFullyVerified(profile), true);
    assert.equal(isSpecialistBookable(profile), true);
  });

  it("clears verification timestamps when a specialist is pending or rejected", () => {
    const pending = verificationWriteForStatus("PENDING");
    const rejected = verificationWriteForStatus("REJECTED");
    assert.equal(pending.verificationStatus, "PENDING");
    assert.equal(pending.verifiedAt, null);
    assert.equal(pending.idVerifiedAt, null);
    assert.equal(pending.videoVerifiedAt, null);
    assert.equal(rejected.verificationStatus, "REJECTED");
    assert.equal(rejected.verifiedAt, null);
    assert.equal(rejected.idVerifiedAt, null);
    assert.equal(rejected.videoVerifiedAt, null);
  });
});
