import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { formatBRL } from "@/lib/config";
import { pickLocale, t } from "@/lib/i18n";
import { Card, StatusBadge } from "@/components/ui";
import { formatDateTime, formatTimeRange } from "@/lib/format";
import { BookingChat } from "@/components/BookingChat";
import { BookingPilotActions } from "@/components/BookingPilotActions";
import { Breadcrumb } from "@/components/Breadcrumb";
import type { BookingStatus } from "@prisma/client";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Reserva" : "Booking" };
}

function calendarHref(title: string, startIso: string, durationMin: number) {
  const start = new Date(startIso);
  const end = new Date(start.getTime() + durationMin * 60_000);
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${stamp(start)}/${stamp(end)}`,
    details: "GringoTell booking",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/bookings");
  const { id } = await params;
  const locale = await getLocale();
  const strings = t(locale);
  const isPt = locale === "pt";

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      service: true,
      client: { select: { name: true } },
      specialist: { select: { neighborhoods: true, user: { select: { name: true } } } },
    },
  });
  if (!booking) notFound();
  const allowed =
    user.role === "ADMIN" ||
    booking.clientId === user.id ||
    (user.role === "SPECIALIST" && user.specialistProfile?.id === booking.specialistId);
  if (!allowed) {
    return (
      <div className="gt-container py-16">
        <h1 className="gt-h2">{isPt ? "Permissão negada" : "Permission denied"}</h1>
        <p className="mt-3">
          {isPt
            ? "Esta reserva pertence a outra conta. Volte para as suas reservas."
            : "This booking belongs to another account. Go back to your bookings."}
        </p>
        <Link href="/bookings" className="gt-btn gt-btn-primary mt-6">
          {strings.bookings.title}
        </Link>
      </div>
    );
  }

  const title = pickLocale(locale, booking.service.title, booking.service.titleEn);
  const paymentLabel =
    booking.paymentStatus === "PAID"
      ? isPt
        ? "Pagamento confirmado"
        : "Payment confirmed"
      : booking.paymentStatus === "AUTHORIZED"
        ? isPt
          ? "Cartão autorizado"
          : "Card authorized"
        : booking.status === "HOLDING"
          ? isPt
            ? "Aguardando pagamento"
            : "Awaiting payment"
          : booking.paymentStatus === "REFUNDED"
            ? isPt
              ? "Reembolsado"
              : "Refunded"
            : booking.paymentStatus === "PENDING"
              ? isPt
                ? "Pagamento pendente"
                : "Payment pending"
              : booking.paymentStatus;
  const nextStep =
    booking.status === "HOLDING"
      ? isPt
        ? "Conclua o pagamento para enviar o pedido ao especialista."
        : "Finish payment to send the request to the specialist."
      : booking.status === "PENDING"
        ? isPt
          ? "Aguarde o especialista aceitar. Use o chat para combinar o ponto de encontro."
          : "Wait for the specialist to accept. Use chat to agree the meeting point."
        : booking.status === "CONFIRMED"
          ? isPt
            ? "Compareça no horário combinado. Cancele ou reagende até 24 horas antes."
            : "Attend at the agreed time. Cancel or reschedule until 24 hours before."
          : booking.status === "IN_PROGRESS"
            ? isPt
              ? "O atendimento está em andamento."
              : "The appointment is in progress."
            : booking.status === "COMPLETED"
              ? isPt
                ? "Confirme a conclusão e avalie o atendimento."
                : "Confirm completion and review the appointment."
              : isPt
                ? "Esta reserva foi cancelada."
                : "This booking was cancelled.";

  return (
    <div className="gt-container max-w-3xl py-12">
      <Breadcrumb items={[{ href: "/bookings", label: strings.bookings.title }, { label: title }]} />
      <h1 className="gt-h1 mt-4">{title}</h1>
      <Card className="mt-6">
        <StatusBadge status={booking.status} label={strings.status[booking.status as BookingStatus] ?? booking.status} />
        <p className="mt-3">{formatDateTime(booking.scheduledAt.toISOString(), locale)}</p>
        <p className="mt-1 text-sm">
          {formatTimeRange(booking.scheduledAt.toISOString(), booking.service.durationMin, locale)} · {booking.service.durationMin} min
        </p>
        <p className="mt-1 text-sm">
          {isPt ? "Especialista" : "Specialist"}: {booking.specialist.user.name}
        </p>
        {booking.specialist.neighborhoods && (
          <p className="mt-1 text-sm">
            {isPt ? "Bairros de atendimento" : "Service neighborhoods"}: {booking.specialist.neighborhoods}
          </p>
        )}
        <p className="mt-1 font-semibold">{formatBRL(booking.totalCents, locale)}</p>
        <p className="mt-1 text-sm">{paymentLabel}</p>
        {booking.receiptRef && (
          <p className="mt-2 text-sm">
            {isPt ? "Recibo" : "Receipt"}: {booking.receiptRef}
          </p>
        )}
        <ol className="mt-4 space-y-2 text-sm">
          <li>{isPt ? "Pedido criado" : "Request created"} · {formatDateTime(booking.createdAt.toISOString(), locale)}</li>
          {booking.paidAt && <li>{isPt ? "Pagamento registrado" : "Payment recorded"} · {formatDateTime(booking.paidAt.toISOString(), locale)}</li>}
          {booking.specialistAcceptedAt && (
            <li>{isPt ? "Especialista aceitou" : "Specialist accepted"} · {formatDateTime(booking.specialistAcceptedAt.toISOString(), locale)}</li>
          )}
          {booking.cancellationRequestedAt && (
            <li>{isPt ? "Cancelamento solicitado" : "Cancellation requested"} · {formatDateTime(booking.cancellationRequestedAt.toISOString(), locale)}</li>
          )}
        </ol>
        <p className="mt-4 text-sm font-semibold">{nextStep}</p>
        <a
          href={calendarHref(title, booking.scheduledAt.toISOString(), booking.service.durationMin)}
          className="gt-link mt-2"
          target="_blank"
          rel="noreferrer"
        >
          {isPt ? "Adicionar ao calendário" : "Add to calendar"}
        </a>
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
        {booking.status !== "CANCELLED" && booking.status !== "HOLDING" && (
          <BookingChat bookingId={booking.id} currentUserId={user.id} />
        )}
      </Card>
    </div>
  );
}
