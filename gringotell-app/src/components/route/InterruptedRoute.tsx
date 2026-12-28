import type { ReactNode } from "react";
import { LogoGringoTell } from "@/components/brand/LogoGringoTell";

/** A route that stops before an empty milestone: nothing here, or something failed. Never moves. */
export function InterruptedRoute({
  title,
  description,
  heading: Heading = "h2",
  isError = false,
  children,
}: {
  title: string;
  description?: string;
  heading?: "h1" | "h2" | "h3" | "p";
  isError?: boolean;
  /** The way out: at least one clear action. */
  children?: ReactNode;
}) {
  return (
    <div className="gt-interrupted" role={isError ? "alert" : undefined}>
      <div className="flex items-center gap-3" aria-hidden="true">
        <LogoGringoTell size={44} />
        <svg width="150" height="28" viewBox="0 0 150 28" fill="none">
          <path d="M2 14h54" stroke="var(--route)" strokeWidth="4" strokeLinecap="round" />
          <path d="M72 14h38" stroke="var(--line-strong)" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 9" />
          <circle cx="134" cy="14" r="10" fill="white" stroke="var(--line-strong)" strokeWidth="3" />
        </svg>
      </div>
      <Heading className={`mt-5 ${Heading === "h1" ? "gt-h1" : "gt-h3"}`}>{title}</Heading>
      {description && <p className="mt-2 max-w-[60ch] text-[var(--muted)]">{description}</p>}
      {children && <div className="mt-5 flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}
