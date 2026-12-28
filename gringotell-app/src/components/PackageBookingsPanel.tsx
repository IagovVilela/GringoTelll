"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { formatBRL } from "@/lib/config";
import { Card, Badge } from "@/components/ui";
import { BookingPilotActions } from "@/components/BookingPilotActions";

type Step = {
  id: string;
  status: string;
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
      <h2 className="text-xl font-semibold">{isPt ? "Pacotes" : "Packages"}</h2>
      {bookings.map((booking) => (
        <Card key={booking.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold">
                {isPt ? booking.package.title : booking.package.titleEn}
              </h3>
              <p className="text-sm text-slate-600">
                {role === "SPECIALIST"
                  ? booking.client.name
                  : booking.specialist.user.name}
              </p>
              <p className="text-sm text-slate-500">
                {new Date(booking.scheduledAt).toLocaleString(isPt ? "pt-BR" : "en-US", {
                  timeZone: "America/Sao_Paulo",
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            </div>
            <div className="text-right">
              <Badge variant={booking.status === "COMPLETED" ? "success" : "warning"}>
                {strings.status[booking.status as keyof typeof strings.status] ?? booking.status}
              </Badge>
              <p className="mt-2 font-semibold text-emerald-700">{formatBRL(booking.totalCents)}</p>
            </div>
          </div>
          <ol className="mt-4 space-y-3">
            {booking.steps.map((step) => (
              <li key={step.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                <p className="font-medium">
                  {isPt ? step.packageStep.title : step.packageStep.titleEn} · {step.status}
                </p>
                {(step.summaryEn || step.summaryPt) && (
                  <p className="mt-1 text-slate-600">
                    {isPt ? step.summaryPt : step.summaryEn}
                  </p>
                )}
                {(step.pendingEn || step.pendingPt) && (
                  <p className="mt-1 text-amber-800">
                    {isPt ? "Pendente: " : "Pending: "}
                    {isPt ? step.pendingPt : step.pendingEn}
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
                    <input name="summaryEn" placeholder="Summary EN" className="rounded border px-2 py-1" />
                    <input name="summaryPt" placeholder="Resumo PT" className="rounded border px-2 py-1" />
                    <input name="pendingEn" placeholder="Pending EN" className="rounded border px-2 py-1" />
                    <input name="pendingPt" placeholder="Pendente PT" className="rounded border px-2 py-1" />
                    <button className="rounded bg-emerald-600 px-3 py-1 text-white">
                      {isPt ? "Concluir etapa" : "Complete step"}
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ol>
          {(role === "SPECIALIST" || role === "ADMIN") &&
            booking.status !== "COMPLETED" &&
            booking.status !== "CANCELLED" &&
            booking.steps.length > 0 &&
            booking.steps.every((step) => step.status === "COMPLETED") && (
              <button
                type="button"
                className="mt-3 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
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
