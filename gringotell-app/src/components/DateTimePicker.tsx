"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { InterruptedRoute } from "@/components/route/InterruptedRoute";
import { LoadingRoute } from "@/components/route/LoadingRoute";
import { RouteMotif, type Milestone } from "@/components/route/RouteMotif";
import type { Locale } from "@/lib/i18n";
import { formatTimeRange } from "@/lib/format";
import { stepStates } from "@/lib/route";

export type CalendarDay = {
  date: string;
  weekday: number;
  reason: "open" | "holiday" | "weekend" | "closed" | "past";
  holidayEn: string | null;
  holidayPt: string | null;
  slots: { start: string; end: string; durationMin: number }[];
};

export type BookingDetails = {
  title: string;
  specialistName?: string;
  durationMin?: number;
  priceLabel?: string;
};

function monthLabel(date: string, locale: Locale) {
  if (!/^\d{4}-\d{2}/.test(date)) return "";
  const [year, month] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(locale === "pt" ? "pt-BR" : "en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function dayNumber(date: string) {
  return Number(date.slice(-2));
}

function weekdayShort(date: string, locale: Locale) {
  return new Date(`${date}T12:00:00-03:00`).toLocaleDateString(locale === "pt" ? "pt-BR" : "en-US", {
    weekday: "short",
    timeZone: "America/Sao_Paulo",
  });
}

function dayHeading(date: string, locale: Locale) {
  return new Date(`${date}T12:00:00-03:00`).toLocaleDateString(locale === "pt" ? "pt-BR" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Sao_Paulo",
  });
}

export function DateTimePicker({
  days,
  locale,
  value,
  onChange,
  loading,
  failed,
  onRetry,
  details,
}: {
  days: CalendarDay[];
  locale: Locale;
  value: string;
  onChange: (iso: string) => void;
  loading: boolean;
  /** The times could not be read. Different from having no open times. */
  failed: boolean;
  onRetry: () => void;
  details?: BookingDetails;
}) {
  const isPt = locale === "pt";
  const root = useRef<HTMLDivElement>(null);
  const openDays = days.filter((day) => day.slots.length > 0);
  const [cursor, setCursor] = useState("");
  const [selectedDay, setSelectedDay] = useState("");
  const [reason, setReason] = useState("");
  const viewDate = cursor || openDays[0]?.date || days[0]?.date || "";
  const month = viewDate.slice(0, 7);
  const monthDays = days.filter((day) => day.date.startsWith(month));
  const active = days.find((day) => day.date === selectedDay);
  const first = openDays[0];
  const userZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const showLocal = userZone && userZone !== "America/Sao_Paulo";
  const selectedSlot = active?.slots.find((slot) => slot.start === value);

  const grid = useMemo(() => {
    if (!monthDays[0]) return [];
    const lead = new Date(`${monthDays[0].date}T12:00:00-03:00`).getDay();
    return [...Array.from({ length: lead }, () => null), ...monthDays];
  }, [monthDays]);

  function reasonText(day: CalendarDay) {
    if (day.reason === "open") return isPt ? "Horários abertos" : "Open times";
    if (day.reason === "holiday") return isPt ? day.holidayPt ?? "Feriado" : day.holidayEn ?? "Holiday";
    if (day.reason === "weekend") return isPt ? "Fim de semana sem agenda publicada" : "Weekend with no published hours";
    if (day.reason === "past") return isPt ? "Data passada" : "Past date";
    return isPt ? "Sem agenda publicada" : "No published hours";
  }

  function chooseDay(day: CalendarDay) {
    if (day.slots.length === 0) {
      setReason(reasonText(day));
      return;
    }
    setSelectedDay(day.date);
    setCursor(day.date);
    setReason("");
    onChange("");
  }

  function moveDay(from: string, delta: number) {
    const index = days.findIndex((day) => day.date === from);
    const next = days[Math.max(0, Math.min(days.length - 1, index + delta))];
    if (!next) return;
    setCursor(next.date);
    if (next.slots.length > 0) {
      setSelectedDay(next.date);
      setReason("");
      onChange("");
    } else {
      setReason(reasonText(next));
    }
    // The next day may be in a month that is only drawn after this update.
    requestAnimationFrame(() => {
      const buttons = root.current?.querySelectorAll<HTMLElement>(`[data-day="${next.date}"]`) ?? [];
      [...buttons].find((button) => button.offsetParent !== null)?.focus();
    });
  }

  if (loading) {
    return (
      <LoadingRoute
        className="gt-booking-card min-h-[320px]"
        label={isPt ? "Buscando horários" : "Looking for open times"}
        onRetry={onRetry}
      />
    );
  }

  if (failed) {
    return (
      <InterruptedRoute
        heading="h3"
        isError
        title={isPt ? "Não foi possível buscar os horários" : "The open times could not be loaded"}
        description={
          isPt
            ? "Isso não quer dizer que a agenda está cheia. Confira a conexão e tente de novo."
            : "This does not mean the schedule is full. Check your connection and try again."
        }
      >
        <button type="button" className="gt-btn gt-btn-primary" onClick={onRetry}>
          {isPt ? "Tentar de novo" : "Try again"}
        </button>
      </InterruptedRoute>
    );
  }

  if (openDays.length === 0) {
    return (
      <InterruptedRoute
        heading="h3"
        title={isPt ? "Sem horários nos próximos 30 dias" : "No open times in the next 30 days"}
        description={
          isPt
            ? "A agenda deste especialista está cheia ou fechada nesse período. Outros especialistas podem ter horário antes."
            : "This specialist's schedule is full or closed for that period. Other specialists may have an earlier time."
        }
      >
        <Link href="/services" className="gt-btn gt-btn-primary">
          {isPt ? "Ver outros horários" : "See other times"}
        </Link>
      </InterruptedRoute>
    );
  }

  const [dayState, timeState, paymentState] = stepStates([Boolean(selectedDay), Boolean(value), false]);
  const routeLabel = isPt ? "O que falta para reservar" : "What is left to book";
  const milestones: Milestone[] = [
    {
      id: "day",
      label: isPt ? "Dia" : "Day",
      state: dayState,
      detail: selectedDay ? dayHeading(selectedDay, locale) : undefined,
    },
    {
      id: "time",
      label: isPt ? "Hora" : "Time",
      state: timeState,
      detail: selectedSlot ? formatTimeRange(selectedSlot.start, selectedSlot.durationMin, locale) : undefined,
    },
    { id: "payment", label: isPt ? "Pagamento" : "Payment", state: paymentState },
  ];

  return (
    <div
      ref={root}
      className="gt-booking-card min-w-0 max-w-full"
      onKeyDown={(event) => {
        const from = event.target instanceof HTMLElement ? event.target.dataset.day : undefined;
        if (!from) return;
        if (event.key === "ArrowRight") {
          event.preventDefault();
          moveDay(from, 1);
        }
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          moveDay(from, -1);
        }
      }}
    >
      <div className="gt-booking-grid">
        <aside className="gt-booking-details">
          {details && (
            <>
              <p className="font-semibold">{details.title}</p>
              {details.specialistName && <p className="mt-2 text-sm">{details.specialistName}</p>}
              {details.durationMin ? (
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {details.durationMin} min
                  {details.priceLabel ? ` · ${details.priceLabel}` : ""}
                </p>
              ) : details.priceLabel ? (
                <p className="mt-1 text-sm text-[var(--muted)]">{details.priceLabel}</p>
              ) : null}
            </>
          )}
          <p className="mt-3 text-sm text-[var(--muted)]">
            {isPt ? "Fuso do Rio, America/Sao_Paulo." : "Rio time, America/Sao_Paulo."}
            {showLocal ? (isPt ? ` Seu fuso: ${userZone}.` : ` Your timezone: ${userZone}.`) : ""}
          </p>
          {first && (
            <button
              type="button"
              className="gt-btn gt-btn-secondary mt-4 w-full"
              onClick={() => {
                setSelectedDay(first.date);
                setCursor(first.date);
                setReason("");
                onChange(first.slots[0]?.start ?? "");
              }}
            >
              {isPt ? "Primeiro horário" : "First open time"}
            </button>
          )}
          {first && (
            <p className="mt-2 text-sm">
              {dayHeading(first.date, locale)}
              {" · "}
              {formatTimeRange(first.slots[0].start, first.slots[0].durationMin, locale)}
            </p>
          )}
          {/* Lying down on phones, so the days stay near the top of the screen. */}
          <div className="mt-5 sm:hidden">
            <RouteMotif locale={locale} label={routeLabel} milestones={milestones} />
          </div>
          <div className="mt-6 hidden sm:block">
            <RouteMotif orientation="vertical" locale={locale} label={routeLabel} milestones={milestones} />
          </div>
        </aside>

        <div className="gt-booking-month min-w-0">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className="gt-btn gt-btn-secondary"
              onClick={() => {
                const index = days.findIndex((day) => day.date.startsWith(month));
                const prev = days[Math.max(0, index - 1)];
                if (prev) setCursor(prev.date);
              }}
            >
              {isPt ? "Anterior" : "Previous"}
            </button>
            <p className="text-center font-semibold first-letter:uppercase">{monthLabel(viewDate, locale)}</p>
            <button
              type="button"
              className="gt-btn gt-btn-secondary"
              onClick={() => {
                const next = days.find((day) => day.date > `${month}-31`);
                if (next) setCursor(next.date);
              }}
            >
              {isPt ? "Próximo" : "Next"}
            </button>
          </div>
          <div className="mt-3 hidden grid-cols-7 gap-1 sm:grid" role="grid" aria-label={isPt ? "Calendário" : "Calendar"}>
            {(isPt ? ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]).map(
              (label) => (
                <div key={label} className="py-1 text-center text-xs font-semibold text-[var(--muted)]">
                  {label}
                </div>
              ),
            )}
            {grid.map((day, index) =>
              day ? (
                <button
                  key={day.date}
                  type="button"
                  data-day={day.date}
                  role="gridcell"
                  aria-selected={selectedDay === day.date}
                  aria-label={`${weekdayShort(day.date, locale)} ${day.date}. ${reasonText(day)}`}
                  title={reasonText(day)}
                  className={`gt-cal-day ${
                    selectedDay === day.date ? "is-selected" : day.slots.length ? "is-open" : "is-closed"
                  }`}
                  onClick={() => chooseDay(day)}
                >
                  <span>{dayNumber(day.date)}</span>
                  <span className="gt-cal-mark" aria-hidden="true">
                    {day.slots.length ? "•" : day.reason === "holiday" ? (isPt ? "F" : "H") : "–"}
                  </span>
                </button>
              ) : (
                <span key={`empty-${index}`} />
              ),
            )}
          </div>
          <div className="mt-3 flex w-full max-w-full min-w-0 gap-2 overflow-x-auto sm:hidden" aria-label={isPt ? "Dias" : "Days"}>
            {days.map((day) => (
              <button
                key={day.date}
                type="button"
                data-day={day.date}
                className={`gt-chip shrink-0 ${selectedDay === day.date ? "is-active" : ""} ${
                  day.slots.length === 0 ? "opacity-60" : ""
                }`}
                aria-pressed={selectedDay === day.date}
                aria-label={`${weekdayShort(day.date, locale)} ${day.date}. ${reasonText(day)}`}
                onClick={() => chooseDay(day)}
              >
                {weekdayShort(day.date, locale)} {dayNumber(day.date)}
                {day.slots.length === 0 ? (isPt ? " · fechado" : " · closed") : ""}
              </button>
            ))}
          </div>
          {reason && (
            <p className="mt-3 text-sm text-[var(--warning)]" role="status">
              {reason}
            </p>
          )}
          {monthDays.some((day) => day.reason === "holiday") && (
            <ul className="mt-3 space-y-1 text-sm text-[var(--muted)]">
              {monthDays
                .filter((day) => day.reason === "holiday")
                .map((day) => (
                  <li key={day.date}>
                    {dayNumber(day.date)} · {isPt ? day.holidayPt ?? "Feriado" : day.holidayEn ?? "Holiday"}
                  </li>
                ))}
            </ul>
          )}
        </div>

        <div className="gt-booking-times min-w-0">
          <p className="font-semibold">
            {selectedDay ? dayHeading(selectedDay, locale) : isPt ? "Horários" : "Times"}
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">America/Sao_Paulo</p>
          {active ? (
            <div className="mt-3 grid gap-2" role="listbox" aria-label={isPt ? "Horários" : "Times"}>
              {active.slots.map((slot) => (
                <button
                  key={slot.start}
                  type="button"
                  role="option"
                  aria-selected={value === slot.start}
                  className={`gt-time-slot ${value === slot.start ? "is-active" : ""}`}
                  onClick={() => onChange(slot.start)}
                >
                  {formatTimeRange(slot.start, slot.durationMin, locale)}
                  {showLocal
                    ? ` · ${new Date(slot.start).toLocaleTimeString(isPt ? "pt-BR" : "en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}`
                    : ""}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-[var(--muted)]">
              {isPt
                ? "Escolha um dia. Nada fica pré-selecionado."
                : "Choose a day. Nothing is preselected."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
