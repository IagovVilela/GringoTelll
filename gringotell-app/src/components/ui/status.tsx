import type { ReactNode } from "react";

export function Badge({
  children,
  variant = "default",
}: {
  children: ReactNode;
  variant?: "default" | "success" | "warning" | "danger";
}) {
  const styles = {
    default: "bg-[var(--background)] text-[var(--ink)]",
    success: "bg-[var(--success-soft)] text-[var(--success)]",
    warning: "bg-[var(--warning-soft)] text-[var(--warning)]",
    danger: "bg-[var(--danger-soft)] text-[var(--danger)]",
  };

  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[variant]}`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label: string;
}) {
  const tone =
    status === "COMPLETED" || status === "CONFIRMED"
      ? "success"
      : status === "CANCELLED"
        ? "danger"
        : status === "HOLDING" || status === "PENDING"
          ? "warning"
          : "default";
  return (
    <Badge variant={tone}>
      <svg aria-hidden="true" viewBox="0 0 12 12" className="mr-1 h-3 w-3" fill="currentColor">
        {status === "COMPLETED" ? (
          <path d="M2 6.2 4.6 9 10 3" fill="none" stroke="currentColor" strokeWidth="1.6" />
        ) : status === "CANCELLED" ? (
          <path d="M3 3l6 6M9 3l-6 6" fill="none" stroke="currentColor" strokeWidth="1.6" />
        ) : (
          <circle cx="6" cy="6" r="3" />
        )}
      </svg>
      {label}
    </Badge>
  );
}
