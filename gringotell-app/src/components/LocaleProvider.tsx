"use client";

import { createContext, useContext } from "react";
import { t, type Locale, type Translations } from "@/lib/i18n";

type LocaleContextValue = {
  locale: Locale;
  strings: Translations;
};

const LocaleContext = createContext<LocaleContextValue>({
  locale: "en",
  strings: t("en"),
});

export function LocaleProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  return (
    <LocaleContext.Provider value={{ locale, strings: t(locale) }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
