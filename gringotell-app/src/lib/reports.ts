import { prisma } from "@/lib/prisma";

export async function resolveReportTarget(id: string) {
  const booking = await prisma.booking.findUnique({
    where: { id },
    select: { id: true, clientId: true, specialistId: true },
  });
  if (booking) {
    return { kind: "booking" as const, ...booking };
  }

  const packageBooking = await prisma.packageBooking.findUnique({
    where: { id },
    select: { id: true, clientId: true, specialistId: true },
  });
  if (packageBooking) {
    return { kind: "package" as const, ...packageBooking };
  }

  return null;
}

export function reporterOwnsTarget(
  user: { id: string; role: string; specialistProfile?: { id: string } | null },
  target: { clientId: string; specialistId: string },
) {
  return (
    target.clientId === user.id ||
    (user.role === "SPECIALIST" && user.specialistProfile?.id === target.specialistId) ||
    user.role === "ADMIN"
  );
}
