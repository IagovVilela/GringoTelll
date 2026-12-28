import type { CatalogStatus, OperationalStatus, VerificationStatus } from "@prisma/client";
import { isSpecialistBookable, type VerificationFields } from "@/lib/verification";

type BookableService = {
  isActive: boolean;
  catalogStatus: CatalogStatus;
  categoryId: string;
  specialist: VerificationFields & {
    verificationStatus: VerificationStatus;
    operationalStatus: OperationalStatus;
    availabilityRules: unknown[];
    categoryApprovals: { categoryId: string; status: VerificationStatus }[];
  };
};

export function isServiceBookable(service: BookableService): boolean {
  if (!service.isActive || service.catalogStatus !== "ACTIVE") return false;
  if (!isSpecialistBookable(service.specialist)) return false;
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

export const HOUSING_SERVICE_TITLE_EN = "Rental accompaniment and interpretation";
