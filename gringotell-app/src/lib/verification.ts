import type { OperationalStatus, VerificationStatus } from "@prisma/client";

const PUBLIC_DEMO_DOCUMENT = "/demo/sample-rg.svg";

export type VerificationFields = {
  verificationStatus: VerificationStatus | string;
  operationalStatus?: OperationalStatus | string;
  idDocumentPath?: string | null;
  idDocumentUrl?: string | null;
  videoIntroUrl?: string | null;
  idVerifiedAt?: Date | string | null;
  videoVerifiedAt?: Date | string | null;
};

export function hasPrivateIdentityDocument(profile: VerificationFields): boolean {
  if (profile.idDocumentPath) return true;
  const url = profile.idDocumentUrl ?? "";
  if (!url || url === PUBLIC_DEMO_DOCUMENT || url.startsWith("/demo/") || url.startsWith("/uploads/")) {
    return false;
  }
  return false;
}

export function hasIntroVideo(profile: VerificationFields): boolean {
  return Boolean(profile.videoIntroUrl);
}

export function isIdentityVerified(profile: VerificationFields): boolean {
  return Boolean(profile.idVerifiedAt) && hasPrivateIdentityDocument(profile);
}

export function isVideoVerified(profile: VerificationFields): boolean {
  return Boolean(profile.videoVerifiedAt) && hasIntroVideo(profile);
}

export function isFullyVerified(profile: VerificationFields): boolean {
  return (
    profile.verificationStatus === "APPROVED" &&
    isIdentityVerified(profile) &&
    isVideoVerified(profile)
  );
}

export function isSpecialistBookable(profile: VerificationFields & {
  operationalStatus: OperationalStatus | string;
  availabilityRules?: unknown[];
}): boolean {
  if (!isFullyVerified(profile)) return false;
  if (profile.operationalStatus !== "ACTIVE") return false;
  if (profile.availabilityRules && profile.availabilityRules.length === 0) return false;
  return true;
}

export function verificationWriteForStatus(status: VerificationStatus) {
  switch (status) {
    case "APPROVED":
      return {
        verificationStatus: status,
        verifiedAt: new Date(),
        idVerifiedAt: new Date(),
        videoVerifiedAt: new Date(),
      };
    case "PENDING":
    case "REJECTED":
      return {
        verificationStatus: status,
        verifiedAt: null,
        idVerifiedAt: null,
        videoVerifiedAt: null,
      };
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export const verificationSelect = {
  verificationStatus: true,
  operationalStatus: true,
  idDocumentPath: true,
  idDocumentUrl: true,
  videoIntroUrl: true,
  idVerifiedAt: true,
  videoVerifiedAt: true,
} as const;
