import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { z } from "zod";

const messageSchema = z.object({
  body: z.string().min(1).max(2000),
});

async function canAccessBooking(
  userId: string,
  role: string,
  specialistProfileId: string | undefined,
  booking: { clientId: string; specialistId: string },
): Promise<boolean> {
  if (role === "ADMIN") return true;
  if (booking.clientId === userId) return true;
  if (role === "SPECIALIST" && specialistProfileId === booking.specialistId) {
    return true;
  }
  return false;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);

  const { id: bookingId } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
  });

  if (!booking) return jsonError("Booking not found", 404);

  const allowed = await canAccessBooking(
    user.id,
    user.role,
    user.specialistProfile?.id,
    booking,
  );

  if (!allowed) return jsonError("Unauthorized", 401);
  if (
    user.role === "SPECIALIST" &&
    (!booking.requestSentAt || booking.status === "HOLDING")
  ) {
    return jsonError("Unauthorized", 401);
  }

  const messages = await prisma.message.findMany({
    where: { bookingId },
    orderBy: { createdAt: "asc" },
  });

  return jsonSuccess({ messages });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);

  const { id: bookingId } = await params;
  const body = await request.json();
  const parsed = messageSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid message");
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
  });

  if (!booking) return jsonError("Booking not found", 404);

  const allowed = await canAccessBooking(
    user.id,
    user.role,
    user.specialistProfile?.id,
    booking,
  );

  if (!allowed) return jsonError("Unauthorized", 401);

  if (booking.status === "CANCELLED" || booking.status === "HOLDING" || !booking.requestSentAt) {
    return jsonError("Cannot message this booking yet", 400);
  }

  const message = await prisma.message.create({
    data: {
      bookingId,
      senderId: user.id,
      body: parsed.data.body,
    },
  });

  return jsonSuccess({ message });
}
