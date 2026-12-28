"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { formatBRL } from "@/lib/config";
import { formatDateTime, formatTimeRange } from "@/lib/format";
import { announceNavigation } from "@/components/route/PageTransition";
import { DateTimePicker } from "./DateTimePicker";
import { useAvailability } from "./useAvailability";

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
  const [specialistId, setSpecialistId] = useState("");
  const availability = useAvailability(
    specialistId ? `specialistId=${specialistId}&packageSlug=${slug}` : null,
  );
  const [scheduledAt, setScheduledAt] = useState("");
  const [meetings, setMeetings] = useState<
    { packageStepId: string; scheduledAt: string; durationMin: number; title: string; titleEn: string }[]
  >([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!specialistId || !scheduledAt) return;
    fetch(`/api/availability?specialistId=${specialistId}&packageSlug=${slug}&start=${encodeURIComponent(scheduledAt)}`)
      .then((res) => res.json())
      .then((data) => setMeetings(data.meetings ?? []))
      .catch(() => setMeetings([]));
  }, [specialistId, slug, scheduledAt]);

  async function onSubmit(form: FormData) {
    if (!scheduledAt) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/packages/${slug}/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          specialistId,
          scheduledAt,
          notes: form.get("notes") || undefined,
          acceptedPolicy: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? (isPt ? "Não foi possível reservar. Tente de novo." : "The booking did not go through. Try again."));
        return;
      }
      const target = data.checkoutPath ?? "/bookings";
      announceNavigation(target);
      router.push(target);
      router.refresh();
    } catch {
      setError(
        isPt
          ? "A conexão caiu. O especialista, o dia e a hora continuam aqui: tente de novo."
          : "The connection dropped. Your specialist, day and time are still here: try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit(new FormData(event.currentTarget));
      }}
    >
      <p className="text-lg font-bold">{isPt ? "Total" : "Total"}: {formatBRL(priceCents, locale)}</p>
      <label className="block text-sm font-semibold">
        {isPt ? "Especialista" : "Specialist"}
        <select
          required
          value={specialistId}
          onChange={(event) => {
            setSpecialistId(event.target.value);
            setScheduledAt("");
          }}
          className="gt-select mt-1"
        >
          <option value="">{isPt ? "Escolha um especialista" : "Choose a specialist"}</option>
          {specialists.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      {specialistId && (
        <DateTimePicker
          key={specialistId}
          days={availability.days}
          locale={locale}
          value={scheduledAt}
          onChange={setScheduledAt}
          loading={availability.loading}
          failed={availability.failed}
          onRetry={availability.retry}
          details={{
            title: isPt ? "Primeiro encontro do pacote" : "First package meeting",
            specialistName: specialists.find((item) => item.id === specialistId)?.name,
            priceLabel: formatBRL(priceCents, locale),
          }}
        />
      )}
      {scheduledAt && meetings.length > 0 && (
        <ol className="space-y-2 text-sm">
          <li className="font-semibold">{isPt ? "Datas sugeridas de cada etapa" : "Suggested dates for each step"}</li>
          {meetings.map((meeting) => (
            <li key={meeting.packageStepId}>
              {isPt ? meeting.title : meeting.titleEn}
              {" · "}
              {formatDateTime(meeting.scheduledAt, locale)}
              {" · "}
              {formatTimeRange(meeting.scheduledAt, meeting.durationMin, locale)}
            </li>
          ))}
        </ol>
      )}
      <label className="block text-sm font-semibold">
        {isPt ? "Observações" : "Notes"}
        <textarea name="notes" className="gt-textarea mt-1" />
      </label>
      {error && (
        <p className="text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      )}
      <button disabled={loading || !scheduledAt || !specialistId} className="gt-btn gt-btn-primary w-full">
        {scheduledAt
          ? `${isPt ? "Ir ao checkout" : "Go to checkout"} · ${formatBRL(priceCents, locale)}`
          : isPt
            ? "Escolha especialista, dia e hora"
            : "Choose specialist, day and time"}
      </button>
    </form>
  );
}
