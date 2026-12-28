import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import { omitPrivateSpecialistFields } from "@/lib/specialist-profile";
import type { ReportStatus } from "@prisma/client";

export async function GET() {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const reports = await prisma.report.findMany({
    include: {
      reporter: { select: { name: true, email: true } },
      specialist: { include: { user: { select: { name: true } } } },
      packageBooking: { select: { id: true, scheduledAt: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return jsonSuccess({
    reports: reports.map((report) => ({
      ...report,
      specialist: report.specialist ? omitPrivateSpecialistFields(report.specialist) : null,
    })),
  });
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;
  const body = await request.json();
  if (!body.reportId || !body.status) return jsonError("reportId and status required");

  const report = await prisma.report.update({
    where: { id: body.reportId },
    data: {
      status: body.status as ReportStatus,
      adminNotes: body.adminNotes,
    },
  });

  await logAudit(admin.id, "UPDATE_REPORT", "Report", report.id, {
    status: body.status,
  });

  return jsonSuccess({ report });
}
