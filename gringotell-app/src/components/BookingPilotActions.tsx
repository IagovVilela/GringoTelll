"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";

export function BookingPilotActions({
  bookingId,
  kind = "booking",
  role,
  status,
  isDemo,
  clientConfirmed,
  cancellationRequested,
  disputeStatus,
  specialistAcceptedAt,
  onChanged,
}: {
  bookingId: string;
  kind?: "booking" | "package";
  role: string;
  status: string;
  paymentStatus?: string;
  isDemo: boolean;
  clientConfirmed: boolean;
  cancellationRequested: boolean;
  disputeStatus: string;
  specialistAcceptedAt: string | Date | null;
  onChanged?: () => void;
}) {
  const router = useRouter();
  const { locale, strings } = useLocale();
  const isPt = locale === "pt";
  const [error, setError] = useState("");
  const endpoint =
    kind === "package" ? `/api/package-bookings/${bookingId}` : `/api/bookings/${bookingId}`;

  async function run(action: string, extra?: Record<string, string>) {
    setError("");
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error");
      return;
    }
    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
      return;
    }
    onChanged?.();
    router.refresh();
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {isDemo && (
        <span className="rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-900">
          {isPt ? "Demo — não é venda real" : "Demo — not a real sale"}
        </span>
      )}
      {(role === "SPECIALIST" || role === "ADMIN") && status === "PENDING" && !specialistAcceptedAt && (
        <>
          <button
            type="button"
            onClick={() => void run("accept")}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
          >
            {isPt ? "Aceitar" : "Accept"}
          </button>
          <button
            type="button"
            onClick={() => void run("reject")}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-600"
          >
            {isPt ? "Recusar" : "Reject"}
          </button>
        </>
      )}
      {role === "FOREIGNER" && status === "HOLDING" && (
        <a
          href={`/${kind === "package" ? "checkout/package" : "checkout/booking"}/${bookingId}`}
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
        >
          {isPt ? "Continuar checkout" : "Continue checkout"}
        </a>
      )}
      {role === "FOREIGNER" &&
        status !== "CANCELLED" &&
        status !== "HOLDING" &&
        !cancellationRequested && (
        <button
          type="button"
          onClick={() => {
            const reason = window.prompt(strings.bookings.cancelReason);
            if (!reason || reason.trim().length < 3) return;
            void run("cancel-request", { reason: reason.trim() });
          }}
          className="rounded-lg border px-3 py-1.5 text-xs"
        >
          {isPt ? "Solicitar cancelamento" : "Request cancellation"}
        </button>
      )}
      {(role === "FOREIGNER" || role === "SPECIALIST") &&
        disputeStatus !== "OPEN" &&
        status !== "CANCELLED" && (
          <button
            type="button"
            onClick={() => {
              const reason = window.prompt(strings.bookings.disputeReason);
              if (!reason || reason.trim().length < 3) return;
              void run("dispute", { reason: reason.trim() });
            }}
            className="rounded-lg border border-amber-200 px-3 py-1.5 text-xs text-amber-800"
          >
            {isPt ? "Abrir disputa" : "Open dispute"}
          </button>
        )}
      {role === "FOREIGNER" && status === "COMPLETED" && !clientConfirmed && (
        <button
          type="button"
          onClick={() => void run("confirm-completion")}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs text-white"
        >
          {isPt ? "Confirmar conclusão" : "Confirm completion"}
        </button>
      )}
      {cancellationRequested && (
        <span className="text-xs text-slate-500">
          {isPt ? "Cancelamento solicitado" : "Cancellation requested"}
        </span>
      )}
      {error && <p className="w-full text-xs text-red-600">{error}</p>}
    </div>
  );
}
