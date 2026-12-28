"use client";

import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";

const OPTIONS: { value: Locale; short: string; name: string; lang: string }[] = [
  { value: "en", short: "EN", name: "English", lang: "en" },
  { value: "pt", short: "PT", name: "Português", lang: "pt-BR" },
];

export function LocaleSwitcher({ current }: { current: Locale }) {
  const router = useRouter();

  async function switchLocale(locale: Locale) {
    if (locale === current) return;
    await fetch("/api/locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale }),
    });
    router.refresh();
  }

  return (
    <div role="group" aria-label={current === "pt" ? "Idioma" : "Language"} className="gt-locale">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          lang={option.lang}
          aria-label={`${option.short}, ${option.name}`}
          aria-pressed={current === option.value}
          onClick={() => void switchLocale(option.value)}
        >
          {option.short}
        </button>
      ))}
    </div>
  );
}
