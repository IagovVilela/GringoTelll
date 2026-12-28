"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { formatBRL } from "@/lib/config";

export function PackageBookingForm({
  slug,
  specialists,
  priceCents,
}: {
  slug: string;
  specialists: { id: string; name: string }[];
  priceCents: number;
}) {
  const router = useRouter();
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const [specialistId, setSpecialistId] = useState(specialists[0]?.id ?? "");
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!specialistId) return;
    fetch(`/api/availability?specialistId=${specialistId}&packageSlug=${slug}`)
      .then((res) => res.json())
      .then((data) => setSlots(data.slots ?? []))
      .catch(() => setSlots([]))
      .finally(() => setSlotsLoading(false));
  }, [specialistId, slug]);

  async function onSubmit(form: FormData) {
    setLoading(true);
    const res = await fetch(`/api/packages/${slug}/book`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        specialistId,
        scheduledAt: form.get("scheduledAt"),
        notes: form.get("notes") || undefined,
        acceptedPolicy: true,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Error");
      return;
    }
    router.push(data.checkoutPath ?? "/bookings");
    router.refresh();
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit(new FormData(event.currentTarget));
      }}
    >
      <p className="text-sm text-slate-600">
        {isPt ? "Horários em America/Sao_Paulo" : "Times shown in America/Sao_Paulo"}
      </p>
      <p className="text-lg font-semibold text-emerald-700">
        {isPt ? "Total" : "Total"}: {formatBRL(priceCents)}
      </p>
      <label className="block text-sm font-medium">
        {isPt ? "Especialista" : "Specialist"}
        <select
          value={specialistId}
          onChange={(event) => {
          setSpecialistId(event.target.value);
          setSlots([]);
          setSlotsLoading(true);
        }}
          className="mt-1 w-full rounded-lg border px-3 py-2"
        >
          {specialists.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium">
        {isPt ? "Primeiro encontro" : "First meeting"}
        <select
          name="scheduledAt"
          required
          disabled={slotsLoading || slots.length === 0}
          className="mt-1 w-full rounded-lg border px-3 py-2"
        >
          {slots.map((slot) => (
            <option key={slot} value={slot}>
              {new Date(slot).toLocaleString(isPt ? "pt-BR" : "en-US", {
                timeZone: "America/Sao_Paulo",
              })}
            </option>
          ))}
        </select>
      </label>
      {slotsLoading && (
        <p className="text-sm text-slate-600">
          {isPt ? "Carregando horários…" : "Loading times…"}
        </p>
      )}
      {!slotsLoading && slots.length === 0 && (
        <p className="text-sm text-amber-700">
          {isPt ? "Sem horários disponíveis." : "No available times."}
        </p>
      )}
      <textarea
        name="notes"
        placeholder={isPt ? "Observações" : "Notes"}
        className="w-full rounded-lg border px-3 py-2"
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        disabled={loading || slotsLoading || slots.length === 0 || !specialistId}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-white disabled:opacity-60"
      >
        {isPt ? "Ir ao checkout" : "Go to checkout"} · {formatBRL(priceCents)}
      </button>
    </form>
  );
}
