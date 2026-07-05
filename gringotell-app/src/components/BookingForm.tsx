"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatBRL } from "@/lib/config";
import { useLocale } from "@/components/LocaleProvider";

type Service = {
  id: string;
  title: string;
  priceCents: number;
  durationMin: number;
  specialist: {
    user: { name: string };
    ratingAvg: number;
    ratingCount: number;
  };
};

export function BookingForm({ service }: { service: Service }) {
  const router = useRouter();
  const { strings } = useLocale();
  const s = strings.services;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const form = new FormData(e.currentTarget);
    const date = form.get("date") as string;
    const time = form.get("time") as string;
    const scheduledAt = new Date(`${date}T${time}:00`).toISOString();

    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: service.id,
        scheduledAt,
        notes: form.get("notes") || undefined,
      }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? strings.auth.errorGeneric);
      return;
    }

    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
    } else {
      router.push("/bookings?success=true");
      router.refresh();
    }
  }

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().split("T")[0];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg bg-slate-50 p-4">
        <p className="font-medium text-slate-900">{service.title}</p>
        <p className="text-sm text-slate-600">
          {service.specialist.user.name} · {service.durationMin}{" "}
          {s.minutes} · {formatBRL(service.priceCents)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium">{s.date}</label>
          <input
            name="date"
            type="date"
            required
            min={minDate}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{s.time}</label>
          <input
            name="time"
            type="time"
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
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

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {loading
          ? s.booking
          : `${s.bookFor} ${formatBRL(service.priceCents)}`}
      </button>
    </form>
  );
}
