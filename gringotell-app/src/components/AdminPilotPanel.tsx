"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui";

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

export function AdminPilotPanel() {
  const [funnel, setFunnel] = useState<Funnel | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [refundId, setRefundId] = useState("");
  const [specialists, setSpecialists] = useState<Specialist[]>([]);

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
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-8">
      <Card>
        <h2 className="text-lg font-semibold">Pilot funnel (demo excluded)</h2>
        {funnel && (
          <div className="mt-3 grid gap-3 text-sm md:grid-cols-3">
            <p>Playbook views: {funnel.playbookToPaid.playbookViews}</p>
            <p>Paid bookings: {funnel.playbookToPaid.paidBookings}</p>
            <p>Conversion: {(funnel.playbookToPaid.conversion * 100).toFixed(1)}%</p>
          </div>
        )}
        <ul className="mt-3 text-sm text-slate-600">
          {funnel?.events.map((event) => (
            <li key={event.name}>
              {event.name}: {event._count}
            </li>
          ))}
        </ul>
        <h3 className="mt-4 font-medium">Client origin</h3>
        <ul className="mt-2 text-sm text-slate-600">
          {funnel?.sources.map((source) => (
            <li key={source.referredByCode ?? "direct"}>
              {source.referredByCode ?? "direct"}: {source._count}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">Reports queue</h2>
        <div className="mt-3 space-y-2">
          {reports.length === 0 && <p className="text-sm text-slate-500">No reports.</p>}
          {reports.map((report) => (
            <div key={report.id} className="rounded-lg border p-3 text-sm">
              <p className="font-medium">
                {report.reason} · {report.status}
              </p>
              <p>{report.description}</p>
              <p className="text-slate-500">
                {report.reporter.name} → {report.specialist?.user.name ?? "platform"}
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
                  Resolve
                </button>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">Category approvals</h2>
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
        <h2 className="text-lg font-semibold">Refund booking</h2>
        <div className="mt-3 flex gap-2">
          <input
            value={refundId}
            onChange={(event) => setRefundId(event.target.value)}
            placeholder="Booking ID"
            className="flex-1 rounded-lg border px-3 py-2 text-sm"
          />
          <button
            className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white"
            onClick={async () => {
              await fetch("/api/admin/refunds", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ bookingId: refundId }),
              });
            }}
          >
            Refund
          </button>
        </div>
      </Card>
    </div>
  );
}
