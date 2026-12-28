import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { canUseCheckout, checkoutIsTest, isDemoMode } from "@/lib/demo";
import { expireCheckoutHolds } from "@/lib/scheduling";
import { confirmBookingPayment, isHoldActive } from "@/lib/checkout";
import { startCheckout } from "@/lib/payments";
import { isStripeConfigured } from "@/lib/stripe";
import { getActiveCancellationPolicy, publicCancellationPolicy } from "@/lib/policy";
import { feeBreakdown } from "@/lib/payments";

async function loadCheckout(kind: string, id: string, userId: string) {
  if (kind === "booking") {
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        service: true,
        specialist: { include: { user: { select: { name: true } } } },
      },
    });
    if (!booking || booking.clientId !== userId) return null;
    return {
      kind: "booking" as const,
      booking,
      title: booking.service.title,
      titleEn: booking.service.titleEn,
      scopePt: booking.service.scopePt,
      scopeEn: booking.service.scopeEn,
      specialistName: booking.specialist.user.name,
      editHref: `/services/${booking.serviceId}`,
      durationMin: booking.service.durationMin,
    };
  }
  if (kind === "package") {
    const booking = await prisma.packageBooking.findUnique({
      where: { id },
      include: {
        package: { include: { steps: { orderBy: { sortOrder: "asc" } } } },
        specialist: { include: { user: { select: { name: true } } } },
        steps: true,
      },
    });
    if (!booking || booking.clientId !== userId) return null;
    return {
      kind: "package" as const,
      booking,
      title: booking.package.title,
      titleEn: booking.package.titleEn,
      scopePt: booking.package.includesPt,
      scopeEn: booking.package.includesEn,
      specialistName: booking.specialist.user.name,
      editHref: `/packages/${booking.package.slug}`,
      durationMin: booking.package.steps[0]?.durationMin ?? 60,
    };
  }
  return null;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);
  await expireCheckoutHolds();
  const { kind, id } = await params;
  const checkout = await loadCheckout(kind, id, user.id);
  if (!checkout) return jsonError("Checkout not found", 404);
  const policy = await getActiveCancellationPolicy();
  const fees = feeBreakdown(checkout.booking.totalCents);
  return jsonSuccess({
    checkout: {
      ...checkout,
      holdActive: isHoldActive(checkout.booking),
      fees,
      policy: publicCancellationPolicy(policy),
      demo: isDemoMode() && !isStripeConfigured(),
      test: checkoutIsTest(),
    },
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "FOREIGNER") return jsonError("Unauthorized", 401);
  if (!canUseCheckout(user)) return jsonError("Checkout is restricted", 403);

  await expireCheckoutHolds();
  const { kind, id } = await params;
  if (kind !== "booking" && kind !== "package") return jsonError("Invalid checkout");

  const checkout = await loadCheckout(kind, id, user.id);
  if (!checkout) return jsonError("Checkout not found", 404);
  if (!isHoldActive(checkout.booking)) {
    return jsonError("Checkout hold expired", 409);
  }

  const body = await request.json();
  const method = body.method === "PIX" ? "PIX" : body.method === "CARD" ? "CARD" : null;
  if (!method) return jsonError("method must be CARD or PIX");

  const demoCheckout = isDemoMode() && (!isStripeConfigured() || body.simulate === true);
  if (demoCheckout) {
    const paymentStatus = method === "CARD" ? "AUTHORIZED" : "PAID";
    const demoMethod = method === "CARD" ? "DEMO_CARD" : "DEMO_PIX";
    const booking = await confirmBookingPayment({
      kind,
      id,
      method: demoMethod,
      paymentStatus,
      demo: true,
    });
    return jsonSuccess({
      booking,
      receiptRef: booking.receiptRef,
      paymentStatus: booking.paymentStatus,
      message:
        method === "CARD"
          ? "Demo card authorization recorded. The specialist can now review the request."
          : "Demo Pix payment recorded. The specialist can now review the request.",
    });
  }

  if (!isStripeConfigured()) return jsonError("Payments are not configured", 503);

  const minHold = new Date(Date.now() + 30 * 60_000);
  if (!checkout.booking.holdExpiresAt || checkout.booking.holdExpiresAt < minHold) {
    if (kind === "booking") {
      await prisma.booking.update({
        where: { id },
        data: { holdExpiresAt: minHold, expiresAt: minHold },
      });
    } else {
      await prisma.packageBooking.update({
        where: { id },
        data: { holdExpiresAt: minHold, expiresAt: minHold },
      });
    }
    checkout.booking.holdExpiresAt = minHold;
  }

  const checkoutUrl = await startCheckout({
    kind,
    id,
    title: checkout.titleEn,
    amountCents: checkout.booking.totalCents,
    method,
    successPath: `/checkout/${kind}/${id}?success=true`,
    cancelPath: `/checkout/${kind}/${id}`,
    holdExpiresAt: checkout.booking.holdExpiresAt,
  });
  return jsonSuccess({ checkoutUrl });
}
