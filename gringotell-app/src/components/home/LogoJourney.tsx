"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { LogoGringoTell } from "@/components/brand/LogoGringoTell";
import type { Locale } from "@/lib/i18n";

const ROUTE = "M272 386Q222 421 195.5 375A190 190 0 1 1 524.5 375";

/** `at` is how much of the route is already drawn when it reaches the stop. */
const STOPS = [
  { pt: "Chegada", en: "Arrival", x: 195.5, y: 375, at: 0.1, labelX: 167, labelY: 383, anchor: "end" },
  { pt: "CPF", en: "CPF", x: 195.5, y: 185, at: 0.33, labelX: 167, labelY: 193, anchor: "end" },
  { pt: "Banco", en: "Bank", x: 360, y: 90, at: 0.55, labelX: 360, labelY: 56, anchor: "middle" },
  { pt: "Moradia", en: "Housing", x: 524.5, y: 185, at: 0.78, labelX: 553, labelY: 193, anchor: "start" },
  { pt: "Saúde", en: "Health", x: 524.5, y: 375, at: 1, labelX: 553, labelY: 383, anchor: "start" },
] as const;

/**
 * The balloon draws itself, the G appears and the 30-day route leaves the tail.
 * Plays once, when it comes into view, and stays. Without JavaScript the finished drawing is shown.
 */
export function LogoJourney({ locale }: { locale: Locale }) {
  const ref = useRef<SVGSVGElement>(null);
  const isPt = locale === "pt";

  useEffect(() => {
    const element = ref.current;
    if (!element || element.getBoundingClientRect().top < window.innerHeight) return;
    element.dataset.play = "wait";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        element.dataset.play = "in";
        observer.disconnect();
      },
      { threshold: 0.5 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      delete element.dataset.play;
    };
  }, []);

  return (
    <svg
      ref={ref}
      className="gt-logo-journey"
      viewBox="0 0 720 500"
      role="img"
      aria-label={
        isPt
          ? "Rota dos 30 dias saindo do balão do GringoTell: chegada, CPF, banco, moradia e saúde"
          : "The 30-day route leaving the GringoTell balloon: arrival, CPF, bank, housing and health"
      }
    >
      <circle className="gt-lj-orbit" cx="360" cy="280" r="190" />
      <path className="gt-lj-route" pathLength="1" d={ROUTE} />
      <circle className="gt-lj-outline" pathLength="1" cx="360" cy="280" r="103" transform="rotate(130 360 280)" />
      <g className="gt-lj-logo">
        <LogoGringoTell size={210} x={255} y={175} />
      </g>
      {STOPS.map((stop) => (
        <g key={stop.en} className="gt-lj-stop" style={{ "--at": stop.at } as CSSProperties}>
          <circle className="gt-lj-ring" cx={stop.x} cy={stop.y} r="13" />
          <circle className="gt-lj-dot" cx={stop.x} cy={stop.y} r="5" />
          <text x={stop.labelX} y={stop.labelY} textAnchor={stop.anchor}>
            {isPt ? stop.pt : stop.en}
          </text>
        </g>
      ))}
    </svg>
  );
}
