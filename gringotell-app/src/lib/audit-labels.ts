import { formatBRL } from "@/lib/config";
import type { Locale, Translations } from "@/lib/i18n";

export type AuditLogEntry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string | null;
  createdAt: string;
  admin: { name: string; email: string };
};

export type AuditCategoryFilter =
  | "payouts"
  | "bookings"
  | "specialists"
  | "services"
  | "playbooks"
  | "users";

export type AuditDisplay = {
  title: string;
  summary: string;
  category: AuditCategoryFilter;
  badgeVariant: "default" | "success" | "warning";
};

type AuditStrings = Translations["admin"]["audit"];

const ACTION_CATEGORIES: Record<string, AuditCategoryFilter> = {
  CREATE_PAYOUT: "payouts",
  UPDATE_PAYOUT: "payouts",
  UPDATE_BOOKING: "bookings",
  REQUEST_CANCELLATION: "bookings",
  OPEN_DISPUTE: "bookings",
  CONFIRM_COMPLETION: "bookings",
  CANCEL_BOOKING: "bookings",
  REJECT_BOOKING: "bookings",
  REFUND_BOOKING: "bookings",
  REFUND_PACKAGE_BOOKING: "bookings",
  PAYMENT_NEEDS_REFUND_REVIEW: "bookings",
  UPDATE_SPECIALIST: "specialists",
  CREATE_SERVICE: "services",
  UPDATE_SERVICE: "services",
  DELETE_SERVICE: "services",
  CREATE_PLAYBOOK: "playbooks",
  UPDATE_PLAYBOOK: "playbooks",
  DELETE_PLAYBOOK: "playbooks",
  BAN_USER: "users",
  UNBAN_USER: "users",
  RESET_PASSWORD: "users",
  UPDATE_USER: "users",
};

function parseDetails(details: string | null): Record<string, unknown> {
  if (!details) return {};
  try {
    const parsed: unknown = JSON.parse(details);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function interpolate(template: string, vars: Record<string, string>): string {
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, value),
    template,
  );
}

function statusLabel(
  status: string,
  labels: AuditStrings["statusLabels"],
): string {
  const key = status as keyof typeof labels;
  return key in labels ? labels[key] : status;
}

function humanizeAction(action: string): string {
  return action
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getActionTitle(action: string, audit: AuditStrings): string {
  const key = action as keyof typeof audit.actions;
  if (key in audit.actions) {
    return audit.actions[key];
  }
  return humanizeAction(action);
}

function getBadgeVariant(
  action: string,
  details: Record<string, unknown>,
): AuditDisplay["badgeVariant"] {
  if (
    action === "BAN_USER" ||
    (action === "UPDATE_SPECIALIST" && details.verificationStatus === "REJECTED") ||
    (action === "UPDATE_BOOKING" &&
      (details.status === "CANCELLED" || details.disputeStatus === "OPEN"))
  ) {
    return "warning";
  }

  if (
    action === "UNBAN_USER" ||
    details.verificationStatus === "APPROVED" ||
    details.disputeStatus === "RESOLVED" ||
    (action === "UPDATE_PAYOUT" && details.status === "PAID")
  ) {
    return "success";
  }

  return "default";
}

function buildSummary(
  action: string,
  details: Record<string, unknown>,
  audit: AuditStrings,
  locale: Locale,
): string {
  const { summaries: s, statusLabels: sl } = audit;

  switch (action) {
    case "CREATE_PAYOUT": {
      if (typeof details.amountCents === "number") {
        return interpolate(s.payoutAmount, {
          amount: formatBRL(details.amountCents),
        });
      }
      return s.payoutCreatedGeneric;
    }
    case "UPDATE_PAYOUT": {
      if (details.status === "PAID") return s.payoutMarkedPaid;
      if (typeof details.status === "string") {
        return interpolate(s.payoutStatus, {
          status: statusLabel(details.status, sl),
        });
      }
      return s.payoutUpdatedGeneric;
    }
    case "UPDATE_BOOKING": {
      if (details.disputeStatus === "OPEN") return s.disputeOpened;
      if (details.disputeStatus === "RESOLVED") return s.disputeResolved;
      if (details.status === "CANCELLED") return s.bookingCancelled;
      if (typeof details.status === "string") {
        return interpolate(s.bookingStatus, {
          status: statusLabel(details.status, sl),
        });
      }
      if (details.adminNotes || details.disputeNotes) return s.bookingNotesUpdated;
      return s.bookingUpdatedGeneric;
    }
    case "UPDATE_SPECIALIST": {
      if (details.verificationStatus === "APPROVED") return s.specialistApproved;
      if (details.verificationStatus === "REJECTED") return s.specialistRejected;
      if (details.verificationStatus === "PENDING") return s.specialistPending;
      return s.specialistUpdatedGeneric;
    }
    case "CREATE_SERVICE": {
      if (typeof details.title === "string") {
        return interpolate(s.serviceCreated, { title: details.title });
      }
      return s.serviceCreatedGeneric;
    }
    case "UPDATE_SERVICE": {
      if (details.isActive === true) return s.serviceActivated;
      if (details.isActive === false) return s.serviceDeactivated;
      if (typeof details.priceCents === "number") {
        return interpolate(s.servicePriceChanged, {
          amount: formatBRL(details.priceCents),
        });
      }
      if (typeof details.title === "string") {
        return interpolate(s.serviceTitleChanged, { title: details.title });
      }
      return s.serviceUpdatedGeneric;
    }
    case "DELETE_SERVICE": {
      if (typeof details.title === "string") {
        return interpolate(s.serviceDeleted, { title: details.title });
      }
      return s.serviceDeletedGeneric;
    }
    case "CREATE_PLAYBOOK": {
      if (typeof details.slug === "string") {
        return interpolate(s.playbookCreated, { slug: details.slug });
      }
      return s.playbookCreatedGeneric;
    }
    case "UPDATE_PLAYBOOK": {
      if (details.published === true) return s.playbookPublished;
      if (details.published === false) return s.playbookUnpublished;
      if (typeof details.title === "string") {
        return interpolate(s.playbookTitleChanged, { title: details.title });
      }
      return s.playbookUpdatedGeneric;
    }
    case "DELETE_PLAYBOOK":
      return s.playbookDeleted;
    case "BAN_USER": {
      const banReason =
        typeof details.banReason === "string" ? details.banReason.trim() : "";
      const reason = banReason
        ? locale === "pt"
          ? ` — ${banReason}`
          : `: ${banReason}`
        : "";
      return interpolate(s.userBanned, { reason });
    }
    case "UNBAN_USER":
      return s.userUnbanned;
    case "RESET_PASSWORD":
      return s.passwordReset;
    case "UPDATE_USER": {
      if (typeof details.name === "string") {
        return interpolate(s.userNameChanged, { name: details.name });
      }
      return s.userUpdatedGeneric;
    }
    default:
      return s.generic;
  }
}

export function formatAuditLog(
  log: AuditLogEntry,
  locale: Locale,
  audit: AuditStrings,
): AuditDisplay {
  const details = parseDetails(log.details);
  const category = ACTION_CATEGORIES[log.action] ?? "users";

  return {
    title: getActionTitle(log.action, audit),
    summary: buildSummary(log.action, details, audit, locale),
    category,
    badgeVariant: getBadgeVariant(log.action, details),
  };
}

export function getAuditCategory(action: string): AuditCategoryFilter | null {
  return ACTION_CATEGORIES[action] ?? null;
}

export const AUDIT_FILTER_CATEGORIES: AuditCategoryFilter[] = [
  "payouts",
  "bookings",
  "specialists",
  "services",
  "playbooks",
  "users",
];

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function groupAuditLogsByDate(
  logs: AuditLogEntry[],
  locale: Locale,
  dateLabels: { today: string; yesterday: string },
): { label: string; logs: AuditLogEntry[] }[] {
  const groups = new Map<string, { label: string; logs: AuditLogEntry[] }>();
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const localeTag = locale === "pt" ? "pt-BR" : "en-US";

  for (const log of logs) {
    const date = new Date(log.createdAt);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

    let label: string;
    if (isSameCalendarDay(date, today)) {
      label = dateLabels.today;
    } else if (isSameCalendarDay(date, yesterday)) {
      label = dateLabels.yesterday;
    } else {
      label = date.toLocaleDateString(localeTag, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    }

    const existing = groups.get(key);
    if (existing) {
      existing.logs.push(log);
    } else {
      groups.set(key, { label, logs: [log] });
    }
  }

  return Array.from(groups.values());
}

export function formatAuditTimestamp(dateStr: string, locale: Locale): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffSec = Math.round((now.getTime() - date.getTime()) / 1000);
  const localeTag = locale === "pt" ? "pt-BR" : "en-US";

  if (diffSec < 60) {
    return new Intl.RelativeTimeFormat(localeTag, { numeric: "auto" }).format(
      -diffSec,
      "second",
    );
  }

  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) {
    return new Intl.RelativeTimeFormat(localeTag, { numeric: "auto" }).format(
      -diffMin,
      "minute",
    );
  }

  const diffHour = Math.round(diffMin / 60);
  if (diffHour < 24 && isSameCalendarDay(date, now)) {
    return new Intl.RelativeTimeFormat(localeTag, { numeric: "auto" }).format(
      -diffHour,
      "hour",
    );
  }

  return date.toLocaleString(localeTag, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
    hour: "2-digit",
    minute: "2-digit",
  });
}

const CATEGORY_STYLES: Record<
  AuditCategoryFilter,
  { bg: string; text: string; symbol: string }
> = {
  payouts: { bg: "bg-[var(--brand-soft)]", text: "text-[var(--brand-dark)]", symbol: "R$" },
  bookings: { bg: "bg-sky-50", text: "text-sky-700", symbol: "B" },
  specialists: { bg: "bg-violet-50", text: "text-violet-700", symbol: "E" },
  services: { bg: "bg-amber-50", text: "text-amber-700", symbol: "S" },
  playbooks: { bg: "bg-rose-50", text: "text-rose-700", symbol: "G" },
  users: { bg: "bg-[var(--background)]", text: "text-[var(--ink)]", symbol: "U" },
};

export function getAuditCategoryStyle(category: AuditCategoryFilter) {
  return CATEGORY_STYLES[category];
}
