import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { formatBRL } from "@/lib/config";
import { t, pickLocale } from "@/lib/i18n";
import { Card, Badge } from "@/components/ui";
import { ReviewForm } from "@/components/ReviewForm";
import { BookingChat } from "@/components/BookingChat";
import { BookingStatusActions } from "@/components/BookingStatusActions";
import { BookingPilotActions } from "@/components/BookingPilotActions";
import { BookingSummaryForm } from "@/components/BookingSummaryForm";
import { PackageBookingsPanel } from "@/components/PackageBookingsPanel";
import type { BookingStatus } from "@prisma/client";

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const locale = await getLocale();
  const strings = t(locale);
  const { success } = await searchParams;

  const bookings = await prisma.booking.findMany({
    where:
      user.role === "SPECIALIST" && user.specialistProfile
        ? { specialistId: user.specialistProfile.id, requestSentAt: { not: null } }
        : { clientId: user.id },
    include: {
      service: true,
      client: { select: { name: true } },
      specialist: {
        select: {
          id: true,
          user: { select: { name: true } },
        },
      },
      review: true,
    },
    orderBy: { scheduledAt: "desc" },
  });

  const statusLabels = strings.status;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold">{strings.bookings.title}</h1>

      {success && (
        <div className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-emerald-800">
          {strings.bookings.success}
        </div>
      )}

      <div className="mt-8 space-y-6">
        {bookings.map((booking) => (
          <Card key={booking.id}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold">
                  {pickLocale(
                    locale,
                    booking.service.title,
                    booking.service.titleEn,
                  )}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {user.role === "SPECIALIST"
                    ? `${strings.bookings.client}: ${booking.client.name}`
                    : `${strings.bookings.specialist}: ${booking.specialist.user.name}`}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {new Date(booking.scheduledAt).toLocaleString(
                    locale === "pt" ? "pt-BR" : "en-US",
                    {
                      timeZone: "America/Sao_Paulo",
                      dateStyle: "medium",
                      timeStyle: "short",
                    },
                  )}
                </p>
                {booking.notes && (
                  <p className="mt-2 text-sm text-slate-500">
                    {strings.bookings.notes}: {booking.notes}
                  </p>
                )}
              </div>
              <div className="text-right">
                <Badge
                  variant={
                    booking.status === "COMPLETED" ? "success" : "warning"
                  }
                >
                  {statusLabels[booking.status as BookingStatus] ??
                    booking.status}
                </Badge>
                <p className="mt-2 font-semibold text-emerald-700">
                  {formatBRL(booking.totalCents)}
                </p>
              </div>
            </div>

            <BookingPilotActions
              bookingId={booking.id}
              role={user.role}
              status={booking.status}
              paymentStatus={booking.paymentStatus}
              isDemo={booking.isDemo}
              clientConfirmed={Boolean(booking.clientConfirmedCompletionAt)}
              cancellationRequested={Boolean(booking.cancellationRequestedAt)}
              disputeStatus={booking.disputeStatus}
              specialistAcceptedAt={booking.specialistAcceptedAt}
            />
            <BookingSummaryForm
              bookingId={booking.id}
              role={user.role}
              status={booking.status}
              summaryPt={booking.summaryPt}
              summaryEn={booking.summaryEn}
              pendingPt={booking.pendingPt}
              pendingEn={booking.pendingEn}
            />
            {booking.status !== "PENDING" && (
              <BookingStatusActions
                bookingId={booking.id}
                currentStatus={booking.status}
                role={user.role}
              />
            )}

            {booking.status !== "CANCELLED" && booking.status !== "HOLDING" && (
              <BookingChat bookingId={booking.id} currentUserId={user.id} />
            )}

            {booking.status === "COMPLETED" &&
              !booking.review &&
              user.role === "FOREIGNER" && (
                <div className="mt-4">
                  <ReviewForm bookingId={booking.id} />
                </div>
              )}

            {booking.review && (
              <p className="mt-3 text-sm text-slate-600">
                ★ {booking.review.rating}/5 — {booking.review.comment}
              </p>
            )}
          </Card>
        ))}

        {bookings.length === 0 && (
          <p className="text-center text-slate-500">{strings.bookings.empty}</p>
        )}
      </div>

      <PackageBookingsPanel role={user.role} />
    </div>
  );
}
