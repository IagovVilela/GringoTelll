"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoGringoTell } from "@/components/brand/LogoGringoTell";
import { useLocale } from "@/components/LocaleProvider";
import { REDUCED_MOTION, useMediaQuery } from "@/components/useMediaQuery";
import { isEnvironmentChange, LOADING_DELAY_MS, LOADING_TIMEOUT_MS } from "@/lib/route";

const NAVIGATION_EVENT = "gringotell:navigation";

/** Call it right before `router.push`, which no link click announces. */
export function announceNavigation(href: string) {
  window.dispatchEvent(new CustomEvent(NAVIGATION_EVENT, { detail: href }));
}

/**
 * A veil with the logo while the next page is still loading. It only watches navigation:
 * it never delays it, never receives clicks, and leaves as soon as the new page is on screen.
 */
export function PageTransition() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const reducedMotion = useMediaQuery(REDUCED_MOTION, true);
  /** The page being left. Once `pathname` differs from it, the wait is over. */
  const [leaving, setLeaving] = useState<string | null>(null);
  const waiting = leaving === pathname;

  useEffect(() => {
    let timers: number[] = [];

    function stop() {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers = [];
      setLeaving(null);
    }

    function start(href: string) {
      stop();
      const target = new URL(href, window.location.href);
      if (target.origin !== window.location.origin) return;
      if (!isEnvironmentChange(pathname, target.pathname)) return;
      timers = [
        window.setTimeout(() => setLeaving(pathname), LOADING_DELAY_MS),
        window.setTimeout(stop, LOADING_TIMEOUT_MS),
      ];
    }

    function onClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link?.href || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      start(link.href);
    }

    function onAnnounce(event: Event) {
      if (event instanceof CustomEvent && typeof event.detail === "string") start(event.detail);
    }

    document.addEventListener("click", onClick, true);
    window.addEventListener(NAVIGATION_EVENT, onAnnounce);
    window.addEventListener("popstate", stop);
    window.addEventListener("pageshow", stop);
    return () => {
      stop();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(NAVIGATION_EVENT, onAnnounce);
      window.removeEventListener("popstate", stop);
      window.removeEventListener("pageshow", stop);
    };
  }, [pathname]);

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {waiting ? (isPt ? "Abrindo a página" : "Opening the page") : ""}
      </p>
      {waiting && !reducedMotion && (
        <div className="gt-veil" aria-hidden="true">
          <div className="gt-veil-art">
            <svg viewBox="0 0 240 240">
              <circle className="gt-veil-base" cx="120" cy="120" r="104" />
              <circle className="gt-veil-line" pathLength="1" cx="120" cy="120" r="104" />
            </svg>
            <LogoGringoTell size={92} />
          </div>
        </div>
      )}
    </>
  );
}
