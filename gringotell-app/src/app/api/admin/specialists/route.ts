import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import { sanitizeSpecialistProfile } from "@/lib/specialist-profile";
import { verificationWriteForStatus } from "@/lib/verification";
import type { VerificationStatus } from "@prisma/client";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const status = request.nextUrl.searchParams.get("status") as
    | VerificationStatus
    | null;

  const specialists = await prisma.specialistProfile.findMany({
    where: status ? { verificationStatus: status } : undefined,
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      services: { select: { id: true, title: true, isActive: true } },
      categoryApprovals: { include: { category: true } },
      _count: { select: { bookings: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return jsonSuccess({
    specialists: specialists.map((profile) => sanitizeSpecialistProfile(profile)),
  });
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { specialistId, status, idDocumentUrl, videoIntroUrl, categoryId, categoryStatus, operationalStatus } = body as {
    specialistId?: string;
    status?: VerificationStatus;
    idDocumentUrl?: string;
    videoIntroUrl?: string;
    categoryId?: string;
    categoryStatus?: VerificationStatus;
    operationalStatus?: "ACTIVE" | "PAUSED" | "VACATION" | "FULL";
  };

  if (specialistId && categoryId && categoryStatus) {
    const approval = await prisma.specialistCategoryApproval.upsert({
      where: { specialistId_categoryId: { specialistId, categoryId } },
      update: { status: categoryStatus, reviewedAt: new Date() },
      create: {
        specialistId,
        categoryId,
        status: categoryStatus,
        reviewedAt: new Date(),
      },
    });
    await logAudit(admin.id, "UPDATE_SPECIALIST_CATEGORY", "SpecialistCategoryApproval", approval.id, {
      categoryStatus,
    });
    return jsonSuccess({ approval });
  }

  if (!specialistId) {
    return jsonError("specialistId required");
  }

  const data: {
    verificationStatus?: VerificationStatus;
    idDocumentUrl?: string;
    videoIntroUrl?: string;
    verifiedAt?: Date | null;
    idVerifiedAt?: Date | null;
    videoVerifiedAt?: Date | null;
    operationalStatus?: "ACTIVE" | "PAUSED" | "VACATION" | "FULL";
  } = {};

  if (status) {
    if (status !== "PENDING" && status !== "APPROVED" && status !== "REJECTED") {
      return jsonError("Invalid status");
    }
    const current = await prisma.specialistProfile.findUnique({
      where: { id: specialistId },
      select: { idDocumentPath: true, videoIntroUrl: true },
    });
    if (status === "APPROVED" && (!current?.idDocumentPath || !current.videoIntroUrl)) {
      return jsonError("Identity document and intro video are required before approval");
    }
    Object.assign(data, verificationWriteForStatus(status));
  }
  if (operationalStatus) data.operationalStatus = operationalStatus;
  if (idDocumentUrl !== undefined) data.idDocumentUrl = idDocumentUrl;
  if (videoIntroUrl !== undefined) data.videoIntroUrl = videoIntroUrl;

  if (Object.keys(data).length === 0) {
    return jsonError("No fields to update");
  }

  const profile = await prisma.specialistProfile.update({
    where: { id: specialistId },
    data,
    include: {
      user: { select: { name: true, email: true } },
    },
  });

  await logAudit(admin.id, "UPDATE_SPECIALIST", "SpecialistProfile", specialistId, data);

  return jsonSuccess({ profile: sanitizeSpecialistProfile(profile) });
}
