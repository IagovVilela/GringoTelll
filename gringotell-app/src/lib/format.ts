import type { Locale } from "@/lib/i18n";

export function localeTag(locale: Locale): string {
  return locale === "pt" ? "pt-BR" : "en-US";
}

export function formatMoney(cents: number, locale: Locale = "pt"): string {
  return new Intl.NumberFormat(localeTag(locale), {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function formatDateTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(localeTag(locale), {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTimeRange(startIso: string, durationMin: number, locale: Locale): string {
  const start = new Date(startIso);
  const end = new Date(start.getTime() + durationMin * 60_000);
  const time = new Intl.DateTimeFormat(localeTag(locale), {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${time.format(start)}–${time.format(end)}`;
}

export function ratingLabel(
  ratingCount: number,
  ratingAvg: number,
  locale: Locale,
): string {
  if (ratingCount <= 0) {
    return locale === "pt" ? "Novo · sem avaliações" : "New · no reviews";
  }
  const avg = ratingAvg.toFixed(1);
  return locale === "pt"
    ? `${avg} · ${ratingCount} avaliações`
    : `${avg} · ${ratingCount} reviews`;
}

export function formatShortDateTime(date: Date | string, locale: Locale): string {
  return new Intl.DateTimeFormat(localeTag(locale), {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: locale === "pt" ? "2-digit" : "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
