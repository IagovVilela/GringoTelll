"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { formatBRL } from "@/lib/config";

type CheckoutPayload = {
  kind: "booking" | "package";
  title: string;
  titleEn: string;
  scopePt: string;
  scopeEn: string;
  specialistName: string;
  holdActive: boolean;
  demo: boolean;
  test: boolean;
  fees: { platformFeeCents: number; specialistNetCents: number };
  policy: { bodyPt: string; bodyEn: string };
  booking: {
    id: string;
    totalCents: number;
    holdExpiresAt: string | null;
    paymentStatus: string;
    status: string;
    receiptRef: string | null;
    scheduledAt: string;
  };
};

export function CheckoutPanel({ kind, id }: { kind: "booking" | "package"; id: string }) {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const router = useRouter();
  const [data, setData] = useState<CheckoutPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/checkout/${kind}/${id}`)
      .then((res) => res.json())
      .then((payload) => {
        if (payload.checkout) setData(payload.checkout);
        else setError(payload.error ?? "Checkout not found");
      })
      .catch(() => setError(isPt ? "Não foi possível carregar o checkout." : "Could not load checkout."));
  }, [kind, id, isPt]);

  async function pay(method: "CARD" | "PIX") {
    setLoading(true);
    setError("");
    const res = await fetch(`/api/checkout/${kind}/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method, simulate: data?.demo }),
    });
    const payload = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(payload.error ?? "Error");
      return;
    }
    if (payload.checkoutUrl) {
      window.location.href = payload.checkoutUrl;
      return;
    }
    const nextReceipt = payload.receiptRef ?? payload.booking?.receiptRef ?? null;
    setReceipt(nextReceipt);
    setData((current) =>
      current
        ? {
            ...current,
            holdActive: false,
            booking: {
              ...current.booking,
              status: payload.booking?.status ?? "PENDING",
              paymentStatus: payload.paymentStatus ?? payload.booking?.paymentStatus ?? current.booking.paymentStatus,
              receiptRef: nextReceipt,
              holdExpiresAt: null,
            },
          }
        : current,
    );
    router.refresh();
  }

  if (!data) {
    return <p className="text-sm text-slate-600">{error || (isPt ? "Carregando checkout…" : "Loading checkout…")}</p>;
  }

  const title = isPt ? data.title : data.titleEn;
  const scope = isPt ? data.scopePt : data.scopeEn;

  return (
    <div className="space-y-4">
      {(data.demo || data.test) && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {data.demo
            ? isPt
              ? "Checkout de demonstração. Não é uma venda real."
              : "Demo checkout. This is not a real sale."
            : isPt
              ? "Checkout de teste Stripe. Fora dos repasses e das métricas reais."
              : "Stripe test checkout. Excluded from payouts and real metrics."}
        </p>
      )}
      <div>
        <h1 className="text-2xl font-bold">{isPt ? "Checkout" : "Checkout"}</h1>
        <p className="mt-2 font-medium">{title}</p>
        <p className="text-sm text-slate-600">{scope}</p>
        <p className="mt-2 text-sm">
          {isPt ? "Especialista" : "Specialist"}: {data.specialistName}
        </p>
        <p className="text-sm text-slate-500">
          {new Date(data.booking.scheduledAt).toLocaleString(isPt ? "pt-BR" : "en-US", {
            timeZone: "America/Sao_Paulo",
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </p>
      </div>
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between">
          <dt>{isPt ? "Preço" : "Price"}</dt>
          <dd>{formatBRL(data.booking.totalCents)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>{isPt ? "Taxa da plataforma (20%)" : "Platform fee (20%)"}</dt>
          <dd>{formatBRL(data.fees.platformFeeCents)}</dd>
        </div>
        <div className="flex justify-between font-semibold">
          <dt>{isPt ? "Total" : "Total"}</dt>
          <dd>{formatBRL(data.booking.totalCents)}</dd>
        </div>
      </dl>
      <p className="text-xs text-slate-500">{isPt ? data.policy.bodyPt : data.policy.bodyEn}</p>
      {data.booking.holdExpiresAt && data.holdActive && (
        <p className="text-sm text-slate-600">
          {isPt ? "Horário reservado até " : "Time held until "}
          {new Date(data.booking.holdExpiresAt).toLocaleTimeString(isPt ? "pt-BR" : "en-US", {
            timeZone: "America/Sao_Paulo",
          })}
        </p>
      )}
      {data.booking.status !== "HOLDING" && (
        <p className="text-sm text-emerald-700">
          {isPt ? "Pagamento registrado. O especialista já pode revisar o pedido." : "Payment recorded. The specialist can now review the request."}
          {data.booking.receiptRef ? ` · ${data.booking.receiptRef}` : ""}
        </p>
      )}
      {receipt && (
        <p className="text-sm text-emerald-700">
          {isPt ? "Recibo" : "Receipt"}: {receipt}
        </p>
      )}
      {data.holdActive && data.booking.status === "HOLDING" && (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => void pay("CARD")}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-white disabled:opacity-60"
          >
            {isPt ? "Pagar com cartão" : "Pay with card"}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void pay("PIX")}
            className="rounded-lg border border-emerald-600 px-4 py-2 text-emerald-700 disabled:opacity-60"
          >
            {isPt ? "Pagar com Pix" : "Pay with Pix"}
          </button>
        </div>
      )}
      {!data.holdActive && data.booking.status === "HOLDING" && (
        <p className="text-sm text-red-600">
          {isPt ? "A reserva do horário expirou." : "The time hold expired."}
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <a href="/bookings" className="inline-block text-sm text-emerald-700 underline">
        {isPt ? "Ver reservas" : "View bookings"}
      </a>
    </div>
  );
}
