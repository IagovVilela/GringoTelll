import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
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
      _count: { select: { bookings: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return jsonSuccess({ specialists });
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { specialistId, status, idDocumentUrl, videoIntroUrl } = body as {
    specialistId?: string;
    status?: VerificationStatus;
    idDocumentUrl?: string;
    videoIntroUrl?: string;
  };

  if (!specialistId) {
    return jsonError("specialistId required");
  }

  const data: {
    verificationStatus?: VerificationStatus;
    idDocumentUrl?: string;
    videoIntroUrl?: string;
  } = {};

  if (status) data.verificationStatus = status;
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

  return jsonSuccess({ profile });
}
