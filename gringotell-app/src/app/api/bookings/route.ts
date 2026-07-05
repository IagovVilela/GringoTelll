import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { bookingSchema } from "@/lib/validations";
import { calculateFees, isStripeConfigured, stripe } from "@/lib/stripe";
import {
  sendBookingConfirmationEmail,
  sendBookingNotificationToSpecialist,
} from "@/lib/email";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const where =
    user.role === "SPECIALIST" && user.specialistProfile
      ? { specialistId: user.specialistProfile.id }
      : { clientId: user.id };

  const bookings = await prisma.booking.findMany({
    where,
    include: {
      service: true,
      client: { select: { name: true, email: true } },
      specialist: {
        include: { user: { select: { name: true, email: true } } },
      },
      review: true,
    },
    orderBy: { scheduledAt: "desc" },
  });

  return jsonSuccess({ bookings });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "FOREIGNER") {
    return jsonError("Only foreigners can book services", 401);
  }

  const body = await request.json();
  const parsed = bookingSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
  }

  const service = await prisma.service.findUnique({
    where: { id: parsed.data.serviceId },
    include: {
      specialist: {
        include: { user: { select: { name: true, email: true } } },
      },
    },
  });

  if (!service || !service.isActive) {
    return jsonError("Service not found", 404);
  }

  if (service.specialist.verificationStatus !== "APPROVED") {
    return jsonError("Specialist not verified", 400);
  }

  const { platformFeeCents } = calculateFees(service.priceCents);

  const booking = await prisma.booking.create({
    data: {
      clientId: user.id,
      specialistId: service.specialistId,
      serviceId: service.id,
      scheduledAt: new Date(parsed.data.scheduledAt),
      notes: parsed.data.notes,
      totalCents: service.priceCents,
      platformFeeCents,
      status: "PENDING",
      paymentStatus: isStripeConfigured() ? "PENDING" : "PAID",
    },
    include: {
      service: true,
      specialist: {
        include: { user: { select: { name: true, email: true } } },
      },
    },
  });

  if (!isStripeConfigured() || !stripe) {
    const confirmed = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "CONFIRMED" },
      include: {
        service: true,
        specialist: {
          include: { user: { select: { name: true, email: true } } },
        },
      },
    });

    await Promise.all([
      sendBookingConfirmationEmail({
        to: user.email,
        clientName: user.name,
        specialistName: confirmed.specialist.user.name,
        serviceTitle: confirmed.service.titleEn,
        scheduledAt: confirmed.scheduledAt,
        totalCents: confirmed.totalCents,
      }),
      sendBookingNotificationToSpecialist({
        to: confirmed.specialist.user.email,
        specialistEmail: confirmed.specialist.user.email,
        clientName: user.name,
        specialistName: confirmed.specialist.user.name,
        serviceTitle: confirmed.service.titleEn,
        scheduledAt: confirmed.scheduledAt,
        totalCents: confirmed.totalCents,
      }),
    ]).catch(() => {});

    return jsonSuccess({
      booking: confirmed,
      checkoutUrl: null,
      message: "Booking created (demo mode — Stripe not configured)",
    });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "brl",
          product_data: {
            name: service.titleEn,
            description: `GringoTell — ${service.specialist.user.name}`,
          },
          unit_amount: service.priceCents,
        },
        quantity: 1,
      },
    ],
    metadata: {
      bookingId: booking.id,
    },
    success_url: `${appUrl}/bookings?success=true&booking=${booking.id}`,
    cancel_url: `${appUrl}/services/${service.id}?cancelled=true`,
  });

  await prisma.booking.update({
    where: { id: booking.id },
    data: { stripeSessionId: session.id },
  });

  return jsonSuccess({
    booking,
    checkoutUrl: session.url,
  });
}
