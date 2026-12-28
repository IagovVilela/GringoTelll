"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";

export function BookingSummaryForm({
  bookingId,
  role,
  status,
  summaryPt,
  summaryEn,
  pendingPt,
  pendingEn,
}: {
  bookingId: string;
  role: string;
  status: string;
  summaryPt: string | null;
  summaryEn: string | null;
  pendingPt: string | null;
  pendingEn: string | null;
}) {
  const router = useRouter();
  const { locale, strings } = useLocale();
  const isPt = locale === "pt";
  const [error, setError] = useState("");
  const canEdit =
    (role === "SPECIALIST" || role === "ADMIN") &&
    (status === "IN_PROGRESS" || status === "COMPLETED");
  const hasSummary = Boolean(summaryPt || summaryEn || pendingPt || pendingEn);

  if (!canEdit && !hasSummary) return null;

  return (
    <div className="mt-4 rounded-lg bg-[var(--background)] p-3 text-sm">
      {hasSummary && (
        <>
          {(summaryPt || summaryEn) && (
            <p>
              <span className="font-medium">{strings.bookings.summary}: </span>
              {isPt ? summaryPt || summaryEn : summaryEn || summaryPt}
            </p>
          )}
          {(pendingPt || pendingEn) && (
            <p className="mt-1 text-amber-800">
              <span className="font-medium">{strings.bookings.pending}: </span>
              {isPt ? pendingPt || pendingEn : pendingEn || pendingPt}
            </p>
          )}
        </>
      )}
      {canEdit && (
        <form
          className="mt-3 grid gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const res = await fetch(`/api/bookings/${bookingId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "summary",
                summaryPt: form.get("summaryPt"),
                summaryEn: form.get("summaryEn"),
                pendingPt: form.get("pendingPt"),
                pendingEn: form.get("pendingEn"),
              }),
            });
            const data = await res.json();
            if (!res.ok) {
              setError(data.error ?? "Error");
              return;
            }
            router.refresh();
          }}
        >
          <input
            name="summaryEn"
            defaultValue={summaryEn ?? ""}
            placeholder="Summary EN"
            className="rounded border px-2 py-1"
          />
          <input
            name="summaryPt"
            defaultValue={summaryPt ?? ""}
            placeholder="Resumo PT"
            className="rounded border px-2 py-1"
          />
          <input
            name="pendingEn"
            defaultValue={pendingEn ?? ""}
            placeholder="Pending EN"
            className="rounded border px-2 py-1"
          />
          <input
            name="pendingPt"
            defaultValue={pendingPt ?? ""}
            placeholder="Pendente PT"
            className="rounded border px-2 py-1"
          />
          <button className="rounded bg-[var(--brand)] px-3 py-1 text-white">
            {strings.bookings.saveSummary}
          </button>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </form>
      )}
    </div>
  );
}
