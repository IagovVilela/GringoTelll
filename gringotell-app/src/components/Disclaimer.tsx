import type { Locale } from "@/lib/i18n";
import { t } from "@/lib/i18n";

export function Disclaimer({
  category,
  locale,
}: {
  category: string;
  locale: Locale;
}) {
  const strings = t(locale);
  const text =
    category === "HEALTH"
      ? strings.disclaimer.health
      : category === "BUREAUCRACY"
        ? strings.disclaimer.bureaucracy
        : category === "WORK"
          ? strings.disclaimer.work
          : null;

  if (!text) return null;

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      {text}
    </div>
  );
}
