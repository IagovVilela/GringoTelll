import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import type { ServiceCategory } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (admin instanceof Response) return admin;

    const { searchParams } = request.nextUrl;
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");
    const city = searchParams.get("city");
    const category = searchParams.get("category") as ServiceCategory | null;

    const createdAt: { gte?: Date; lte?: Date } = {};
    if (dateFrom) createdAt.gte = new Date(dateFrom);
    if (dateTo) createdAt.lte = new Date(dateTo);

    const bookingWhere = {
      ...(Object.keys(createdAt).length > 0 ? { createdAt } : {}),
      ...(category ? { service: { category } } : {}),
      ...(city ? { specialist: { city } } : {}),
    };

    const [
      totalBookings,
      completedBookings,
      cancelledBookings,
      openDisputes,
      revenue,
      byCategory,
      byCity,
      byStatus,
    ] = await Promise.all([
      prisma.booking.count({ where: bookingWhere }),
      prisma.booking.count({
        where: { ...bookingWhere, status: "COMPLETED" },
      }),
      prisma.booking.count({
        where: { ...bookingWhere, status: "CANCELLED" },
      }),
      prisma.booking.count({
        where: { ...bookingWhere, disputeStatus: "OPEN" },
      }),
      prisma.booking.aggregate({
        where: { ...bookingWhere, paymentStatus: "PAID" },
        _sum: { totalCents: true, platformFeeCents: true },
      }),
      prisma.booking.groupBy({
        by: ["serviceId"],
        where: bookingWhere,
        _count: true,
        _sum: { totalCents: true },
      }),
      prisma.booking.groupBy({
        by: ["specialistId"],
        where: bookingWhere,
        _count: true,
      }),
      prisma.booking.groupBy({
        by: ["status"],
        where: bookingWhere,
        _count: true,
      }),
    ]);

    const serviceIds = byCategory.map((g) => g.serviceId);
    const services =
      serviceIds.length > 0
        ? await prisma.service.findMany({
            where: { id: { in: serviceIds } },
            select: { id: true, category: true, title: true },
          })
        : [];
    const serviceMap = new Map(services.map((s) => [s.id, s]));

    const categoryBreakdown = byCategory.map((g) => ({
      serviceId: g.serviceId,
      title: serviceMap.get(g.serviceId)?.title ?? "Unknown",
      category: serviceMap.get(g.serviceId)?.category ?? "UNKNOWN",
      count: g._count,
      revenueCents: g._sum.totalCents ?? 0,
    }));

    const specialistIds = byCity.map((g) => g.specialistId);
    const specialists =
      specialistIds.length > 0
        ? await prisma.specialistProfile.findMany({
            where: { id: { in: specialistIds } },
            select: { id: true, city: true, user: { select: { name: true } } },
          })
        : [];
    const specialistMap = new Map(specialists.map((s) => [s.id, s]));

    const cityBreakdown = byCity.map((g) => ({
      specialistId: g.specialistId,
      city: specialistMap.get(g.specialistId)?.city ?? "Unknown",
      specialistName: specialistMap.get(g.specialistId)?.user.name ?? "Unknown",
      count: g._count,
    }));

    return jsonSuccess({
      summary: {
        totalBookings,
        completedBookings,
        cancelledBookings,
        openDisputes,
        revenueCents: revenue._sum.totalCents ?? 0,
        platformFeeCents: revenue._sum.platformFeeCents ?? 0,
      },
      byStatus,
      categoryBreakdown,
      cityBreakdown,
      filters: { dateFrom, dateTo, city, category },
    });
  } catch (error) {
    console.error("GET /api/admin/reports failed:", error);
    return jsonError("Failed to load reports", 500);
  }
}
