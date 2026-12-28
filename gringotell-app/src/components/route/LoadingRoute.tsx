"use client";

import { useEffect, useState } from "react";
import { LogoGringoTell } from "@/components/brand/LogoGringoTell";
import { useLocale } from "@/components/LocaleProvider";
import { LOADING_DELAY_MS, LOADING_TIMEOUT_MS } from "@/lib/route";

export function RouteDots() {
  return (
    <span className="gt-dots" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

/**
 * Mount it while something is loading and unmount it when the data arrives.
 * Nothing shows during the first 400ms. After the timeout it offers a way out.
 */
export function LoadingRoute({
  label,
  onRetry,
  retryLabel,
  timeoutMs = LOADING_TIMEOUT_MS,
  compact = false,
  className = "",
}: {
  label: string;
  /** Without it, the timeout offers a page reload. */
  onRetry?: () => void;
  retryLabel?: string;
  timeoutMs?: number;
  /** Only the dots and the text, for tight places such as the chat. */
  compact?: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const [phase, setPhase] = useState<"quiet" | "waiting" | "late">("quiet");

  useEffect(() => {
    if (phase === "late") return;
    const timer = window.setTimeout(
      () => setPhase(phase === "quiet" ? "waiting" : "late"),
      phase === "quiet" ? LOADING_DELAY_MS : timeoutMs,
    );
    return () => window.clearTimeout(timer);
  }, [phase, timeoutMs]);

  return (
    <div className={`gt-loading ${compact ? "is-compact" : ""} ${className}`} role="status" aria-live="polite">
      {phase === "waiting" && (
        <>
          {!compact && <LogoGringoTell size={44} state="loading" />}
          <RouteDots />
          <p>{label}</p>
        </>
      )}
      {phase === "late" && (
        <>
          <p>
            {isPt
              ? "Está demorando mais que o normal. Confira a conexão e tente de novo."
              : "This is taking longer than usual. Check your connection and try again."}
          </p>
          <button
            type="button"
            className="gt-btn gt-btn-secondary"
            onClick={() => {
              setPhase("quiet");
              if (onRetry) onRetry();
              else window.location.reload();
            }}
          >
            {retryLabel ?? (isPt ? "Tentar de novo" : "Try again")}
          </button>
        </>
      )}
    </div>
  );
}
