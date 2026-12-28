"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { useLocale } from "@/components/LocaleProvider";
import { formatBRL } from "@/lib/config";

type Funnel = {
  events: { name: string; _count: number }[];
  sources: { referredByCode: string | null; _count: number }[];
  playbookToPaid: { playbookViews: number; paidBookings: number; conversion: number };
};

type Specialist = {
  id: string;
  user: { name: string };
  categories: string;
  categoryApprovals: { categoryId: string; status: string; category: { slug: string; name: string } }[];
};

type Report = {
  id: string;
  reason: string;
  description: string;
  status: string;
  reporter: { name: string; email: string };
  specialist: { user: { name: string } } | null;
};

type Payout = {
  id: string;
  amountCents: number;
  status: string;
  eligibleAt: string | null;
  specialist: { user: { name: string } };
  booking: { service: { title: string } } | null;
  packageBooking: { package: { title: string } } | null;
};

export function AdminPilotPanel() {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const [funnel, setFunnel] = useState<Funnel | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [refundId, setRefundId] = useState("");
  const [refundMessage, setRefundMessage] = useState("");
  const [specialists, setSpecialists] = useState<Specialist[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);

  useEffect(() => {
    fetch("/api/admin/funnel")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.playbookToPaid) setFunnel(data);
      })
      .catch(() => {});
    fetch("/api/admin/reports-queue")
      .then((res) => res.json())
      .then((data) => setReports(data.reports ?? []))
      .catch(() => {});
    fetch("/api/admin/specialists")
      .then((res) => res.json())
      .then((data) => setSpecialists(data.specialists ?? []))
      .catch(() => {});
    fetch("/api/admin/payouts")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setPayouts(data?.payouts ?? []))
      .catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-8">
      <Card>
        <h2 className="text-lg font-semibold">
          {isPt ? "Funil do piloto (demo excluído)" : "Pilot funnel (demo excluded)"}
        </h2>
        {funnel && (
          <div className="mt-3 grid gap-3 text-sm md:grid-cols-3">
            <p>
              {isPt ? "Visualizações de guia" : "Playbook views"}: {funnel.playbookToPaid.playbookViews}
            </p>
            <p>
              {isPt ? "Reservas pagas" : "Paid bookings"}: {funnel.playbookToPaid.paidBookings}
            </p>
            <p>
              {isPt ? "Conversão" : "Conversion"}: {(funnel.playbookToPaid.conversion * 100).toFixed(1)}%
            </p>
          </div>
        )}
        <ul className="mt-3 text-sm text-slate-600">
          {funnel?.events.map((event) => (
            <li key={event.name}>
              {event.name}: {event._count}
            </li>
          ))}
        </ul>
        <h3 className="mt-4 font-medium">{isPt ? "Origem do cliente" : "Client origin"}</h3>
        <ul className="mt-2 text-sm text-slate-600">
          {funnel?.sources.map((source) => (
            <li key={source.referredByCode ?? "direct"}>
              {source.referredByCode ?? (isPt ? "direto" : "direct")}: {source._count}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">{isPt ? "Fila de denúncias" : "Reports queue"}</h2>
        <div className="mt-3 space-y-2">
          {reports.length === 0 && (
            <p className="text-sm text-slate-500">{isPt ? "Nenhuma denúncia." : "No reports."}</p>
          )}
          {reports.map((report) => (
            <div key={report.id} className="rounded-lg border p-3 text-sm">
              <p className="font-medium">
                {report.reason} · {report.status}
              </p>
              <p>{report.description}</p>
              <p className="text-slate-500">
                {report.reporter.name} → {report.specialist?.user.name ?? (isPt ? "plataforma" : "platform")}
              </p>
              {report.status === "OPEN" && (
                <button
                  className="mt-2 rounded bg-emerald-600 px-3 py-1 text-white"
                  onClick={async () => {
                    await fetch("/api/admin/reports-queue", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ reportId: report.id, status: "RESOLVED" }),
                    });
                    setReports((current) =>
                      current.map((item) =>
                        item.id === report.id ? { ...item, status: "RESOLVED" } : item,
                      ),
                    );
                  }}
                >
                  {isPt ? "Resolver" : "Resolve"}
                </button>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">
          {isPt ? "Aprovações de categoria" : "Category approvals"}
        </h2>
        <div className="mt-3 space-y-3">
          {specialists.map((specialist) => (
            <div key={specialist.id} className="rounded-lg border p-3 text-sm">
              <p className="font-medium">{specialist.user.name}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {specialist.categoryApprovals.map((approval) => (
                  <button
                    key={approval.categoryId}
                    className="rounded border px-2 py-1"
                    onClick={async () => {
                      await fetch("/api/admin/specialists", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          specialistId: specialist.id,
                          categoryId: approval.categoryId,
                          categoryStatus:
                            approval.status === "APPROVED" ? "REJECTED" : "APPROVED",
                        }),
                      });
                      setSpecialists((current) =>
                        current.map((item) =>
                          item.id !== specialist.id
                            ? item
                            : {
                                ...item,
                                categoryApprovals: item.categoryApprovals.map((row) =>
                                  row.categoryId === approval.categoryId
                                    ? {
                                        ...row,
                                        status:
                                          row.status === "APPROVED" ? "REJECTED" : "APPROVED",
                                      }
                                    : row,
                                ),
                              },
                        ),
                      );
                    }}
                  >
                    {approval.category.slug}: {approval.status}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">{isPt ? "Repasses" : "Payouts"}</h2>
        <div className="mt-3 space-y-2">
          {payouts.length === 0 && (
            <p className="text-sm text-slate-500">{isPt ? "Nenhum repasse." : "No payouts."}</p>
          )}
          {payouts.map((payout) => (
            <div key={payout.id} className="rounded-lg border p-3 text-sm">
              <p className="font-medium">
                {payout.specialist.user.name} — {formatBRL(payout.amountCents)}
              </p>
              <p className="text-slate-600">
                {payout.booking?.service.title ?? payout.packageBooking?.package.title ?? (isPt ? "Manual" : "Manual")}
                {" · "}
                {payout.status}
              </p>
              <p className="text-slate-500">
                {isPt ? "Disponível em" : "Available on"}:{" "}
                {payout.eligibleAt
                  ? new Date(payout.eligibleAt).toLocaleString(isPt ? "pt-BR" : "en-US")
                  : isPt
                    ? "ainda não definida"
                    : "not set yet"}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">{isPt ? "Reembolsar reserva" : "Refund booking"}</h2>
        <div className="mt-3 flex gap-2">
          <input
            value={refundId}
            onChange={(event) => setRefundId(event.target.value)}
            placeholder={isPt ? "ID da reserva" : "Booking ID"}
            className="flex-1 rounded-lg border px-3 py-2 text-sm"
          />
          <button
            className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white"
            onClick={async () => {
              const res = await fetch("/api/admin/refunds", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ bookingId: refundId }),
              });
              const data = await res.json();
              setRefundMessage(
                res.ok
                  ? isPt
                    ? "Reembolso registrado."
                    : "Refund recorded."
                  : data.error ?? (isPt ? "Falha no reembolso." : "Refund failed."),
              );
            }}
          >
            {isPt ? "Reembolsar" : "Refund"}
          </button>
        </div>
        {refundMessage && <p className="mt-2 text-sm text-slate-600">{refundMessage}</p>}
      </Card>
    </div>
  );
}
