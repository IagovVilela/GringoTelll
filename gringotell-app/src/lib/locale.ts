import { cookies } from "next/headers";
import { DEFAULT_LOCALE, type Locale } from "./i18n";

const LOCALE_COOKIE = "gringotell_locale";

export async function getLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const value = cookieStore.get(LOCALE_COOKIE)?.value;
  return value === "pt" ? "pt" : DEFAULT_LOCALE;
}

export async function setLocale(locale: Locale): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
