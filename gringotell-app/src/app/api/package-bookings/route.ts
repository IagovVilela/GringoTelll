import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);

  const where =
    user.role === "SPECIALIST" && user.specialistProfile
      ? { specialistId: user.specialistProfile.id, requestSentAt: { not: null } }
      : user.role === "ADMIN"
        ? {}
        : { clientId: user.id };

  const bookings = await prisma.packageBooking.findMany({
    where,
    include: {
      package: true,
      client: { select: { name: true } },
      specialist: { select: { id: true, user: { select: { name: true } } } },
      steps: { include: { packageStep: true }, orderBy: { packageStep: { sortOrder: "asc" } } },
    },
    orderBy: { scheduledAt: "desc" },
  });

  return jsonSuccess({ bookings });
}
