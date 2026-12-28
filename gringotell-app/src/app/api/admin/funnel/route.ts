import { prisma } from "@/lib/prisma";
import { jsonSuccess } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";

export async function GET() {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const events = await prisma.analyticsEvent.groupBy({
    by: ["name"],
    where: { isDemo: false, isTest: false },
    _count: true,
  });

  const sources = await prisma.user.groupBy({
    by: ["referredByCode"],
    where: { role: "FOREIGNER" },
    _count: true,
  });

  const playbookViews = await prisma.analyticsEvent.count({
    where: { name: "playbook_view", isDemo: false, isTest: false },
  });
  const paid =
    (await prisma.booking.count({
      where: { paymentStatus: "PAID", isDemo: false, isTest: false },
    })) +
    (await prisma.packageBooking.count({
      where: { paymentStatus: "PAID", isDemo: false, isTest: false },
    }));

  return jsonSuccess({
    events,
    sources,
    playbookToPaid: {
      playbookViews,
      paidBookings: paid,
      conversion: playbookViews === 0 ? 0 : paid / playbookViews,
    },
  });
}
