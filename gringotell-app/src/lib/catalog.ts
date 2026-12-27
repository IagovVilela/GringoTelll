import type { CatalogStatus, OperationalStatus, VerificationStatus } from "@prisma/client";

type BookableService = {
  isActive: boolean;
  catalogStatus: CatalogStatus;
  categoryId: string;
  specialist: {
    verificationStatus: VerificationStatus;
    operationalStatus: OperationalStatus;
    availabilityRules: unknown[];
    categoryApprovals: { categoryId: string; status: VerificationStatus }[];
  };
};

export function isServiceBookable(service: BookableService): boolean {
  if (!service.isActive || service.catalogStatus !== "ACTIVE") return false;
  if (service.specialist.verificationStatus !== "APPROVED") return false;
  if (service.specialist.operationalStatus !== "ACTIVE") return false;
  if (service.specialist.availabilityRules.length === 0) return false;
  return service.specialist.categoryApprovals.some(
    (approval) =>
      approval.categoryId === service.categoryId && approval.status === "APPROVED",
  );
}

export const PACKAGE_CATEGORY: Record<string, string> = {
  "first-3-days": "BUREAUCRACY",
  "health-setup": "HEALTH",
  "first-30-days": "BUREAUCRACY",
};
