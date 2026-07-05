"use client";

import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";

export function LocaleSwitcher({ current }: { current: Locale }) {
  const router = useRouter();

  async function switchLocale(locale: Locale) {
    await fetch("/api/locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale }),
    });
    router.refresh();
  }

  return (
    <div className="flex rounded-lg border border-slate-200 text-xs font-medium">
      <button
        type="button"
        onClick={() => switchLocale("en")}
        className={`px-2 py-1 rounded-l-lg ${
          current === "en"
            ? "bg-emerald-600 text-white"
            : "text-slate-600 hover:bg-slate-50"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => switchLocale("pt")}
        className={`px-2 py-1 rounded-r-lg ${
          current === "pt"
            ? "bg-emerald-600 text-white"
            : "text-slate-600 hover:bg-slate-50"
        }`}
      >
        PT
      </button>
    </div>
  );
}
