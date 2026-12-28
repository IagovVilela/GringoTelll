"use client";

import { useLocale } from "@/components/LocaleProvider";
import { APP_CONFIG } from "@/lib/config";
import type { DemoWeek, ServiceView } from "@/lib/home-data";
import { PlayButton } from "./PlayButton";
import { useAutoAdvance } from "./useAutoAdvance";

const ADVANCE_MS = 6000;

export function HowItWorks({
  service,
  week,
  paymentNote,
}: {
  service: ServiceView;
  week: DemoWeek;
  paymentNote: string;
}) {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const { ref, index, playing, select, toggle } = useAutoAdvance(3, ADVANCE_MS);

  const steps = isPt
    ? [
        {
          name: "Escolha o dia e a hora",
          text: "O calendário mostra só horários livres. Feriado, folga e dia lotado aparecem fechados.",
        },
        {
          name: `O horário fica seu por ${APP_CONFIG.checkoutHoldMinutes} minutos`,
          text: "Enquanto você confere o total e paga, ninguém mais consegue reservar.",
        },
        {
          name: "Pague o total que você já viu",
          text: `A taxa de ${APP_CONFIG.platformFeePercent}% do GringoTell está dentro do preço. Nada é somado no fim.`,
        },
      ]
    : [
        {
          name: "Pick a day and a time",
          text: "The calendar shows open times only. Holidays, days off and full days appear closed.",
        },
        {
          name: `The time is yours for ${APP_CONFIG.checkoutHoldMinutes} minutes`,
          text: "While you check the total and pay, nobody else can book it.",
        },
        {
          name: "Pay the total you already saw",
          text: `GringoTell's ${APP_CONFIG.platformFeePercent}% fee is inside the price. Nothing is added at the end.`,
        },
      ];

  const screens = [
    <div key="calendar">
      <div className="gt-demo-week">
        {week.days.map((day) => (
          <div
            key={`${day.weekday}-${day.day}`}
            className={`gt-demo-day ${day.picked ? "is-picked" : day.open ? "" : "is-closed"}`}
          >
            <span>{day.weekday}</span>
            <strong>{day.day}</strong>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {week.times.map((time, timeIndex) => (
          <span key={time} className={`gt-demo-time ${timeIndex === 0 ? "is-picked" : ""}`}>
            {time}
          </span>
        ))}
      </div>
      <p className="gt-meta mt-5">
        {isPt ? "Horário do Rio de Janeiro" : "Rio de Janeiro time"}
      </p>
    </div>,
    <div key="hold">
      <p className="text-[var(--night-muted)]">{isPt ? "Reservado para você" : "Held for you"}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{week.pickedLabel}</p>
      <p className="mt-8 font-mono text-5xl tabular-nums tracking-tight">
        {APP_CONFIG.checkoutHoldMinutes}:00
      </p>
      <div className="gt-hold-bar mt-4" />
      <p className="gt-meta mt-4">
        {isPt ? "Depois disso, o horário volta ao calendário" : "After that, the time returns to the calendar"}
      </p>
    </div>,
    <dl key="total">
      <div className="flex justify-between gap-4 border-b border-[var(--night-line)] pb-4">
        <dt className="text-[var(--night-muted)]">{service.duration}</dt>
        <dd className="text-right font-semibold">{service.specialistName}</dd>
      </div>
      <div className="flex justify-between gap-4 border-b border-[var(--night-line)] py-4">
        <dt className="text-[var(--night-muted)]">
          {isPt ? "Taxa do GringoTell" : "GringoTell fee"} ({APP_CONFIG.platformFeePercent}%)
        </dt>
        <dd className="font-semibold">{isPt ? "Incluída" : "Included"}</dd>
      </div>
      <div className="flex items-end justify-between gap-4 pt-6">
        <dt className="text-lg font-semibold">Total</dt>
        <dd className="gt-price">{service.price}</dd>
      </div>
      <p className="gt-meta mt-5">{paymentNote}</p>
    </dl>,
  ];

  return (
    <div ref={ref} className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
      <ol className="gt-steps">
        {steps.map((step, stepIndex) => (
          <li key={step.name}>
            <button type="button" aria-pressed={stepIndex === index} onClick={() => select(stepIndex)}>
              <span className="gt-step-name block text-xl font-bold tracking-tight">{step.name}</span>
              <span className="gt-step-text mt-1.5 block max-w-[46ch]">{step.text}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="gt-demo-screen">
        <div className="mb-5 flex items-center justify-between gap-3">
          <p className="font-semibold">
            {isPt ? "Exemplo" : "Example"}: {service.title}
          </p>
          <PlayButton playing={playing} onToggle={toggle} isPt={isPt} />
        </div>
        <div className="gt-stack">
          {screens.map((screen, screenIndex) => (
            <div key={screen.key} className={screenIndex === index ? "is-active" : ""}>
              {screen}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
