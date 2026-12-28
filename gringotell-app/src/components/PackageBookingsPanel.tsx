"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { formatBRL } from "@/lib/config";
import { formatDateTime } from "@/lib/format";
import { Card, StatusBadge } from "@/components/ui";
import { BookingPilotActions } from "@/components/BookingPilotActions";
import type { BookingStatus } from "@prisma/client";

type Step = {
  id: string;
  status: string;
  scheduledAt: string | null;
  summaryPt: string | null;
  summaryEn: string | null;
  pendingPt: string | null;
  pendingEn: string | null;
  packageStep: { title: string; titleEn: string };
};

type PackageBooking = {
  id: string;
  status: string;
  paymentStatus: string;
  isDemo: boolean;
  totalCents: number;
  scheduledAt: string;
  clientConfirmedCompletionAt: string | null;
  cancellationRequestedAt: string | null;
  disputeStatus: string;
  specialistAcceptedAt: string | null;
  package: { title: string; titleEn: string };
  client: { name: string };
  specialist: { user: { name: string } };
  steps: Step[];
};

function pendingText(value: string | null) {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "none" || trimmed.toLowerCase() === "nenhum") return "";
  return trimmed;
}

export function PackageBookingsPanel({ role }: { role: string }) {
  const { locale, strings } = useLocale();
  const isPt = locale === "pt";
  const [bookings, setBookings] = useState<PackageBooking[]>([]);

  function load() {
    fetch("/api/package-bookings")
      .then((res) => res.json())
      .then((data) => setBookings(data.bookings ?? []))
      .catch(() => setBookings([]));
  }

  useEffect(() => {
    load();
  }, []);

  if (bookings.length === 0) return null;

  return (
    <section className="mt-10 space-y-4">
      <h2 className="gt-h3">{isPt ? "Pacotes" : "Packages"}</h2>
      {bookings.map((booking) => (
        <Card key={booking.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold">
                {isPt ? booking.package.title : booking.package.titleEn}
              </h3>
              <p className="text-sm text-[var(--muted)]">
                {role === "SPECIALIST"
                  ? booking.client.name
                  : booking.specialist.user.name}
              </p>
              <p className="text-sm text-[var(--muted)]">
                {formatDateTime(booking.scheduledAt, locale)}
              </p>
            </div>
            <div className="text-right">
              <StatusBadge
                status={booking.status}
                label={strings.status[booking.status as BookingStatus] ?? booking.status}
              />
              <p className="mt-2 font-semibold">{formatBRL(booking.totalCents, locale)}</p>
            </div>
          </div>
          <ol className="mt-4 space-y-3">
            {booking.steps.map((step) => {
              const pending = pendingText(isPt ? step.pendingPt : step.pendingEn);
              const stepLabel =
                strings.status[step.status as keyof typeof strings.status] ?? step.status;
              return (
                <li key={step.id} className="rounded-lg bg-[var(--ground)] p-3 text-sm">
                  <p className="font-medium">
                    {isPt ? step.packageStep.title : step.packageStep.titleEn} · {stepLabel}
                  </p>
                  {step.scheduledAt && (
                    <p className="mt-1 text-[var(--muted)]">{formatDateTime(step.scheduledAt, locale)}</p>
                  )}
                  {(step.summaryEn || step.summaryPt) && (
                    <p className="mt-1 text-[var(--muted)]">
                      {isPt ? step.summaryPt : step.summaryEn}
                    </p>
                  )}
                  {pending && (
                    <p className="mt-1 text-[var(--warning)]">
                      {isPt ? "Pendente: " : "Pending: "}
                      {pending}
                    </p>
                  )}
                  {role === "SPECIALIST" && step.status !== "COMPLETED" && (
                    <form
                      className="mt-2 grid gap-2"
                      onSubmit={async (event) => {
                        event.preventDefault();
                        const form = new FormData(event.currentTarget);
                        await fetch(`/api/package-bookings/${booking.id}/steps/${step.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            summaryPt: form.get("summaryPt"),
                            summaryEn: form.get("summaryEn"),
                            pendingPt: form.get("pendingPt"),
                            pendingEn: form.get("pendingEn"),
                          }),
                        });
                        const res = await fetch("/api/package-bookings");
                        const data = await res.json();
                        setBookings(data.bookings ?? []);
                      }}
                    >
                      <label className="text-sm font-semibold">
                        {isPt ? "Resumo em inglês" : "Summary in English"}
                        <input name="summaryEn" className="gt-input mt-1" />
                      </label>
                      <label className="text-sm font-semibold">
                        {isPt ? "Resumo em português" : "Summary in Portuguese"}
                        <input name="summaryPt" className="gt-input mt-1" />
                      </label>
                      <label className="text-sm font-semibold">
                        {isPt ? "Pendência em inglês" : "Pending item in English"}
                        <input name="pendingEn" className="gt-input mt-1" />
                      </label>
                      <label className="text-sm font-semibold">
                        {isPt ? "Pendência em português" : "Pending item in Portuguese"}
                        <input name="pendingPt" className="gt-input mt-1" />
                      </label>
                      <button className="gt-btn gt-btn-primary">
                        {isPt ? "Concluir etapa" : "Complete step"}
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ol>
          {(role === "SPECIALIST" || role === "ADMIN") &&
            booking.status !== "COMPLETED" &&
            booking.status !== "CANCELLED" &&
            booking.steps.length > 0 &&
            booking.steps.every((step) => step.status === "COMPLETED") && (
              <button
                type="button"
                className="gt-btn gt-btn-primary mt-3"
                onClick={async () => {
                  await fetch(`/api/package-bookings/${booking.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "complete" }),
                  });
                  load();
                }}
              >
                {isPt ? "Concluir pacote" : "Complete package"}
              </button>
            )}
          <BookingPilotActions
            bookingId={booking.id}
            kind="package"
            role={role}
            status={booking.status}
            paymentStatus={booking.paymentStatus}
            isDemo={booking.isDemo}
            clientConfirmed={Boolean(booking.clientConfirmedCompletionAt)}
            cancellationRequested={Boolean(booking.cancellationRequestedAt)}
            disputeStatus={booking.disputeStatus}
            specialistAcceptedAt={booking.specialistAcceptedAt}
            onChanged={load}
          />
        </Card>
      ))}
    </section>
  );
}
