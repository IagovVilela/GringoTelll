"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatBRL } from "@/lib/config";
import { useLocale } from "@/components/LocaleProvider";
import { announceNavigation } from "@/components/route/PageTransition";
import { DateTimePicker } from "./DateTimePicker";
import { useAvailability } from "./useAvailability";

type Service = {
  id: string;
  title: string;
  priceCents: number;
  durationMin: number;
  specialistId: string;
  specialist: {
    user: { name: string };
  };
};

export function BookingForm({ service }: { service: Service }) {
  const router = useRouter();
  const { locale, strings } = useLocale();
  const s = strings.services;
  const isPt = locale === "pt";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const availability = useAvailability(
    `specialistId=${service.specialistId}&durationMin=${service.durationMin}`,
  );
  const [scheduledAt, setScheduledAt] = useState("");
  const [policy, setPolicy] = useState<{ titleEn: string; titlePt: string; bodyEn: string; bodyPt: string } | null>(null);

  useEffect(() => {
    fetch("/api/policy")
      .then((res) => res.json())
      .then((data) => setPolicy(data.policy ?? null))
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!scheduledAt) return;
    setLoading(true);
    setError("");

    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: service.id,
          scheduledAt,
          notes: form.get("notes") || undefined,
          acceptedPolicy: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? strings.auth.errorGeneric);
        return;
      }
      const target = data.checkoutPath ?? "/bookings";
      announceNavigation(target);
      router.push(target);
      router.refresh();
    } catch {
      setError(
        isPt
          ? "A conexão caiu. O dia, a hora e as observações continuam aqui: tente de novo."
          : "The connection dropped. Your day, time and notes are still here: try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DateTimePicker
        days={availability.days}
        locale={locale}
        value={scheduledAt}
        onChange={setScheduledAt}
        loading={availability.loading}
        failed={availability.failed}
        onRetry={availability.retry}
        details={{
          title: service.title,
          specialistName: service.specialist.user.name,
          durationMin: service.durationMin,
          priceLabel: formatBRL(service.priceCents, locale),
        }}
      />
      <div>
        <label className="mb-1 block text-sm font-semibold" htmlFor="booking-notes">
          {s.notes}
        </label>
        <textarea id="booking-notes" name="notes" rows={3} className="gt-textarea" placeholder={s.notesPlaceholder} />
      </div>
      {policy && <p className="text-sm text-[var(--muted)]">{isPt ? policy.bodyPt : policy.bodyEn}</p>}
      {error && (
        <p className="text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={loading || !scheduledAt} className="gt-btn gt-btn-primary w-full">
        {loading
          ? s.booking
          : scheduledAt
            ? `${isPt ? "Ir ao checkout" : "Go to checkout"} · ${formatBRL(service.priceCents, locale)}`
            : isPt
              ? "Escolha dia e hora"
              : "Choose a day and time"}
      </button>
    </form>
  );
}
