"use client";

import Link from "next/link";
import { useRef, type KeyboardEvent } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { LogoGringoTell } from "@/components/brand/LogoGringoTell";
import { PersonAvatar } from "@/components/PersonAvatar";
import type { JourneyStop } from "@/lib/home-data";
import { PlayButton } from "./PlayButton";
import { useAutoAdvance } from "./useAutoAdvance";

const ADVANCE_MS = 5000;

/** Each leg ends on its stop: over a hill, Dois Irmãos, up Sugarloaf, down to the neighborhood. */
const LEGS = [
  { d: "M44 116 C62 112 68 72 90 72 C112 72 114 98 134 98", x: 134, y: 98 },
  { d: "M134 98 C158 98 162 44 188 44 C222 44 226 108 262 108", x: 262, y: 108 },
  { d: "M262 108 C338 108 326 26 394 24", x: 394, y: 24 },
  { d: "M394 24 C452 24 440 112 540 112", x: 540, y: 112 },
];

export function JourneyPanel({ stops }: { stops: JourneyStop[] }) {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const { ref, index, playing, select, toggle } = useAutoAdvance(stops.length, ADVANCE_MS);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const legs = LEGS.slice(0, stops.length);

  function onTabKey(event: KeyboardEvent) {
    const last = stops.length - 1;
    const next = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
    tabs.current[next]?.focus();
  }

  return (
    <div ref={ref} className="gt-journey">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">
          {isPt ? "Exemplo de jornada, 30 dias" : "Example journey, 30 days"}
        </h2>
        <PlayButton playing={playing} onToggle={toggle} isPt={isPt} />
      </div>

      <svg aria-hidden="true" className="gt-journey-map" viewBox="0 0 560 142">
        {legs.map((leg) => (
          <path key={leg.d} className="gt-route-base" d={leg.d} />
        ))}
        {legs.map((leg, legIndex) => (
          <path
            key={leg.d}
            pathLength="1"
            className={`gt-route-leg ${legIndex <= index ? "is-done" : ""}`}
            d={leg.d}
          />
        ))}
        <LogoGringoTell size={44} x={2} y={94} />
        {legs.map((leg, legIndex) => (
          <circle
            key={leg.d}
            className={`gt-route-stop ${legIndex === index ? "is-active" : legIndex < index ? "is-done" : ""}`}
            cx={leg.x}
            cy={leg.y}
            r={legIndex === index ? 11 : 8}
          />
        ))}
      </svg>

      <div
        role="tablist"
        aria-label={isPt ? "Do que você precisa" : "What you need"}
        className="gt-tabs"
        onKeyDown={onTabKey}
      >
        {stops.map((stop, stopIndex) => (
          <button
            key={stop.key}
            ref={(element) => {
              tabs.current[stopIndex] = element;
            }}
            type="button"
            role="tab"
            id={`journey-tab-${stop.key}`}
            aria-selected={stopIndex === index}
            aria-controls={`journey-panel-${stop.key}`}
            tabIndex={stopIndex === index ? 0 : -1}
            onClick={() => select(stopIndex)}
          >
            {stop.label}
          </button>
        ))}
      </div>

      <div className="gt-stack mt-5">
        {stops.map((stop, stopIndex) => (
          <div
            key={stop.key}
            role="tabpanel"
            id={`journey-panel-${stop.key}`}
            aria-labelledby={`journey-tab-${stop.key}`}
            className={`flex flex-col ${stopIndex === index ? "is-active" : ""}`}
          >
            <p className="gt-meta">{stop.days}</p>
            <h3 className="mt-1 text-xl font-bold tracking-tight">{stop.service.title}</h3>
            <div className="mt-3 flex items-center gap-3">
              <PersonAvatar
                name={stop.service.specialistName}
                photoUrl={stop.service.specialistPhoto}
                size={40}
              />
              <span className="font-semibold">{stop.service.specialistName}</span>
              {stop.service.isDemo && (
                <span className="gt-demo-tag">{isPt ? "Demonstração" : "Demo"}</span>
              )}
            </div>
            <dl className="gt-facts mb-5 mt-4">
              <div>
                <dt>{isPt ? "Duração" : "Duration"}</dt>
                <dd>{stop.service.duration}</dd>
              </div>
              <div>
                <dt>{isPt ? "Próximo horário" : "Next open time"}</dt>
                <dd>
                  {stop.service.nextTimes[0] ??
                    (isPt ? "Nenhum em 14 dias" : "None in 14 days")}
                </dd>
              </div>
            </dl>
            <Link
              href={`/services/${stop.service.id}`}
              className="gt-btn gt-btn-primary mt-auto w-full"
            >
              {isPt ? "Ver este serviço" : "See this service"} · {stop.service.price}
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
