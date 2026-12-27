"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";

export function PackageBookingForm({
  slug,
  specialists,
  durationMin,
}: {
  slug: string;
  specialists: { id: string; name: string }[];
  durationMin: number;
}) {
  const router = useRouter();
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const [specialistId, setSpecialistId] = useState(specialists[0]?.id ?? "");
  const [slots, setSlots] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!specialistId) return;
    fetch(`/api/availability?specialistId=${specialistId}&durationMin=${durationMin}`)
      .then((res) => res.json())
      .then((data) => setSlots(data.slots ?? []))
      .catch(() => setSlots([]));
  }, [specialistId, durationMin]);

  async function onSubmit(form: FormData) {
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
    if (!res.ok) {
      setError(data.error ?? "Error");
      return;
    }
    router.push("/bookings");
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
      <select
        value={specialistId}
        onChange={(event) => setSpecialistId(event.target.value)}
        className="w-full rounded-lg border px-3 py-2"
      >
        {specialists.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      <select name="scheduledAt" required className="w-full rounded-lg border px-3 py-2">
        {slots.map((slot) => (
          <option key={slot} value={slot}>
            {new Date(slot).toLocaleString(isPt ? "pt-BR" : "en-US", {
              timeZone: "America/Sao_Paulo",
            })}
          </option>
        ))}
      </select>
      {slots.length === 0 && (
        <p className="text-sm text-amber-700">
          {isPt ? "Sem horários disponíveis." : "No available times."}
        </p>
      )}
      <textarea name="notes" className="w-full rounded-lg border px-3 py-2" />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        disabled={slots.length === 0 || !specialistId}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-white disabled:opacity-60"
      >
        {isPt ? "Solicitar pacote" : "Request package"}
      </button>
    </form>
  );
}
