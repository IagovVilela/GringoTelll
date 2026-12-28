"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatBRL } from "@/lib/config";
import { useLocale } from "@/components/LocaleProvider";

type Service = {
  id: string;
  title: string;
  priceCents: number;
  durationMin: number;
  specialistId: string;
  specialist: {
    user: { name: string };
    ratingAvg: number;
    ratingCount: number;
  };
};

export function BookingForm({ service }: { service: Service }) {
  const router = useRouter();
  const { locale, strings } = useLocale();
  const s = strings.services;
  const isPt = locale === "pt";
  const [loading, setLoading] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [error, setError] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [policy, setPolicy] = useState<{ titleEn: string; titlePt: string; bodyEn: string; bodyPt: string } | null>(null);

  useEffect(() => {
    fetch(`/api/availability?specialistId=${service.specialistId}&durationMin=${service.durationMin}`)
      .then((res) => res.json())
      .then((data) => setSlots(data.slots ?? []))
      .catch(() => setSlots([]))
      .finally(() => setSlotsLoading(false));
    fetch("/api/policy")
      .then((res) => res.json())
      .then((data) => setPolicy(data.policy ?? null))
      .catch(() => {});
    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "service_click", entityId: service.id }),
    }).catch(() => {});
  }, [service.durationMin, service.id, service.specialistId]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: service.id,
        scheduledAt: form.get("scheduledAt"),
        notes: form.get("notes") || undefined,
        acceptedPolicy: true,
      }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? strings.auth.errorGeneric);
      return;
    }

    router.push(data.checkoutPath ?? "/bookings");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg bg-slate-50 p-4">
        <p className="font-medium text-slate-900">{service.title}</p>
        <p className="text-sm text-slate-600">
          {service.specialist.user.name} · {service.durationMin} {s.minutes} · {formatBRL(service.priceCents)}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {isPt ? "Fuso America/Sao_Paulo" : "Timezone America/Sao_Paulo"}
        </p>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">{s.date}</label>
        <select
          name="scheduledAt"
          required
          disabled={slotsLoading || slots.length === 0}
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
        >
          {slots.map((slot) => (
            <option key={slot} value={slot}>
              {new Date(slot).toLocaleString(isPt ? "pt-BR" : "en-US", {
                timeZone: "America/Sao_Paulo",
              })}
            </option>
          ))}
        </select>
        {slotsLoading && (
          <p className="mt-2 text-sm text-slate-600">
            {isPt ? "Carregando horários…" : "Loading times…"}
          </p>
        )}
        {!slotsLoading && slots.length === 0 && (
          <p className="mt-2 text-sm text-amber-700">
            {isPt ? "Sem horários disponíveis." : "No available times."}
          </p>
        )}
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">{s.notes}</label>
        <textarea
          name="notes"
          rows={3}
          placeholder={s.notesPlaceholder}
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
        />
      </div>

      {policy && (
        <p className="text-xs text-slate-500">{isPt ? policy.bodyPt : policy.bodyEn}</p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={loading || slotsLoading || slots.length === 0}
        className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        {loading ? s.booking : `${isPt ? "Ir ao checkout" : "Go to checkout"} · ${formatBRL(service.priceCents)}`}
      </button>
    </form>
  );
}
