import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { formatBRL } from "@/lib/config";
import { t, pickLocale } from "@/lib/i18n";
import { Card, StatusBadge, EmptyState } from "@/components/ui";
import { ReviewForm } from "@/components/ReviewForm";
import { BookingChat } from "@/components/BookingChat";
import { BookingStatusActions } from "@/components/BookingStatusActions";
import { BookingPilotActions } from "@/components/BookingPilotActions";
import { BookingSummaryForm } from "@/components/BookingSummaryForm";
import { PackageBookingsPanel } from "@/components/PackageBookingsPanel";
import type { BookingStatus } from "@prisma/client";
import { formatDateTime } from "@/lib/format";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Reservas" : "Bookings" };
}

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; tab?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/bookings");

  const locale = await getLocale();
  const strings = t(locale);
  const { success, tab } = await searchParams;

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
  const now = new Date();
  const visible = bookings.filter((booking) => {
    if (tab === "past") return booking.status === "COMPLETED";
    if (tab === "cancelled") return booking.status === "CANCELLED";
    if (tab === "action") {
      return (
        booking.status === "HOLDING" ||
        booking.status === "PENDING" ||
        (booking.status === "COMPLETED" && !booking.clientConfirmedCompletionAt)
      );
    }
    if (tab === "upcoming" || !tab) {
      return booking.status !== "CANCELLED" && booking.status !== "COMPLETED" && booking.scheduledAt >= now;
    }
    return true;
  });
  const nextBooking = bookings
    .filter((booking) => booking.status !== "CANCELLED" && booking.status !== "COMPLETED" && booking.scheduledAt >= now)
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())[0];

  return (
    <div className="gt-container max-w-4xl py-12">
      <h1 className="gt-h1">{strings.bookings.title}</h1>
      {nextBooking && (
        <Card className="mt-6">
          <p className="text-sm text-[var(--muted)]">{locale === "pt" ? "Próximo compromisso" : "Next appointment"}</p>
          <p className="mt-1 font-semibold">{pickLocale(locale, nextBooking.service.title, nextBooking.service.titleEn)}</p>
          <p className="text-sm">{formatDateTime(nextBooking.scheduledAt.toISOString(), locale)}</p>
        </Card>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {[
          ["upcoming", locale === "pt" ? "Próximas" : "Upcoming"],
          ["action", locale === "pt" ? "Aguardando ação" : "Needs action"],
          ["past", locale === "pt" ? "Passadas" : "Past"],
          ["cancelled", locale === "pt" ? "Canceladas" : "Cancelled"],
        ].map(([key, label]) => (
          <a key={key} href={`/bookings?tab=${key}`} className={`gt-chip ${(!tab && key === "upcoming") || tab === key ? "is-active" : ""}`}>
            {label}
          </a>
        ))}
      </div>

      {success && (
        <div className="mt-4 rounded-lg bg-[var(--brand-soft)] px-4 py-3">
          {strings.bookings.success}
        </div>
      )}

      <div className="mt-8 space-y-6">
        {visible.map((booking) => (
          <Card key={booking.id}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold">
                  <Link href={`/bookings/${booking.id}`}>
                    {pickLocale(locale, booking.service.title, booking.service.titleEn)}
                  </Link>
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {user.role === "SPECIALIST"
                    ? `${strings.bookings.client}: ${booking.client.name}`
                    : `${strings.bookings.specialist}: ${booking.specialist.user.name}`}
                </p>
                <p className="mt-1 text-sm text-[var(--muted)]">{formatDateTime(booking.scheduledAt.toISOString(), locale)}</p>
                {booking.notes && (
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {strings.bookings.notes}: {booking.notes}
                  </p>
                )}
              </div>
              <div className="text-right">
                <StatusBadge
                  status={booking.status}
                  label={statusLabels[booking.status as BookingStatus] ?? booking.status}
                />
                <p className="mt-2 font-semibold">{formatBRL(booking.totalCents, locale)}</p>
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
            {booking.status !== "PENDING" && booking.status !== "HOLDING" && (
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
              <p className="mt-3 text-sm text-[var(--muted)]">
                {booking.review.rating}/5 — {booking.review.comment}
              </p>
            )}
          </Card>
        ))}

        {visible.length === 0 && (
          <EmptyState
            title={strings.bookings.empty}
            actionHref="/services"
            actionLabel={locale === "pt" ? "Ver serviços" : "See services"}
          />
        )}
      </div>

      <PackageBookingsPanel role={user.role} />
    </div>
  );
}
