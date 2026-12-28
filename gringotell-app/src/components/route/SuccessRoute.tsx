"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { LogoGringoTell } from "@/components/brand/LogoGringoTell";

/**
 * Confirmation of something that just happened: the check draws once and the route completes.
 * `fresh` is false when the visitor only came back to look, so nothing moves and focus stays put.
 */
export function SuccessRoute({
  title,
  fresh,
  children,
}: {
  title: string;
  fresh: boolean;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (fresh) heading.current?.focus();
  }, [fresh]);

  return (
    <div className={`gt-success ${fresh ? "is-fresh" : ""}`}>
      <div className="gt-success-art" aria-hidden="true">
        <LogoGringoTell size={56} state={fresh ? "success" : "static"} />
        <svg viewBox="0 0 220 56">
          <path className="gt-success-line" pathLength="1" d="M4 40 C34 40 36 16 66 16 S100 40 130 40 S160 28 180 28" />
          <circle className="gt-success-end" cx="194" cy="28" r="14" />
          <path className="gt-success-check" pathLength="1" d="M187.500 28.500l4.500 4.500 9-10" />
        </svg>
      </div>
      <h1 ref={heading} tabIndex={-1} className="gt-h1 mt-6">
        {title}
      </h1>
      {children}
    </div>
  );
}
