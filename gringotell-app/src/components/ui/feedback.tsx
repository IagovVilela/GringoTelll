import type { ReactNode } from "react";
import { InterruptedRoute } from "@/components/route/InterruptedRoute";

export function EmptyState({
  title,
  actionHref,
  actionLabel,
}: {
  title: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <InterruptedRoute title={title} heading="p">
      {actionHref && actionLabel && (
        <a href={actionHref} className="gt-btn gt-btn-primary">
          {actionLabel}
        </a>
      )}
    </InterruptedRoute>
  );
}

export function ErrorState({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="gt-card border-[var(--danger)]" role="alert">
      <p className="font-semibold text-[var(--danger)]">{title}</p>
      {description && <p className="mt-2 text-[var(--muted)]">{description}</p>}
      {children && <div className="mt-4 flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}

export function Skeleton({ label, className = "h-24" }: { label: string; className?: string }) {
  return (
    <div role="status" className={`animate-pulse rounded-2xl bg-[var(--line)] ${className}`}>
      <span className="sr-only">{label}</span>
    </div>
  );
}
