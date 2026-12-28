import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import { sanitizeSpecialistProfile } from "@/lib/specialist-profile";
import { verificationWriteForStatus } from "@/lib/verification";
import type { VerificationStatus } from "@prisma/client";

export async function GET() {
  const user = await requireAdmin();
  if (user instanceof Response) return user;

  const pendingSpecialists = await prisma.specialistProfile.findMany({
    where: { verificationStatus: "PENDING" },
    include: {
      user: { select: { name: true, email: true, phone: true } },
      services: true,
    },
  });

  const stats = {
    users: await prisma.user.count(),
    specialists: await prisma.specialistProfile.count({
      where: { verificationStatus: "APPROVED" },
    }),
    bookings: await prisma.booking.count({ where: { isDemo: false, isTest: false } }),
    demoBookings: await prisma.booking.count({ where: { OR: [{ isDemo: true }, { isTest: true }] } }),
    revenue: await prisma.booking.aggregate({
      where: { paymentStatus: "PAID", isDemo: false, isTest: false },
      _sum: { totalCents: true },
    }),
  };

  return jsonSuccess({
    pendingSpecialists: pendingSpecialists.map((profile) => sanitizeSpecialistProfile(profile)),
    stats,
  });
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { specialistId, status } = body as {
    specialistId?: string;
    status?: VerificationStatus;
  };

  if (!specialistId || !status) {
    return jsonError("specialistId and status required");
  }
  if (status !== "PENDING" && status !== "APPROVED" && status !== "REJECTED") {
    return jsonError("Invalid status");
  }

  const profile = await prisma.specialistProfile.update({
    where: { id: specialistId },
    data: verificationWriteForStatus(status),
  });

  await logAudit(admin.id, "UPDATE_SPECIALIST", "SpecialistProfile", specialistId, {
    verificationStatus: status,
  });

  return jsonSuccess({ profile: sanitizeSpecialistProfile(profile) });
}
