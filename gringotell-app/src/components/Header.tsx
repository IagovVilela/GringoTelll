import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { APP_CONFIG } from "@/lib/config";
import { t } from "@/lib/i18n";
import { LogoutButton } from "./LogoutButton";
import { LocaleSwitcher } from "./LocaleSwitcher";

export async function Header() {
  const user = await getCurrentUser();
  const locale = await getLocale();
  const strings = t(locale);

  return (
    <header className="border-b border-emerald-100 bg-white/90 backdrop-blur sticky top-0 z-50">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-sm font-bold text-white">
            GT
          </span>
          <div>
            <p className="font-semibold text-slate-900">{APP_CONFIG.name}</p>
            <p className="text-xs text-slate-500">
              {locale === "pt" ? APP_CONFIG.taglinePt : APP_CONFIG.tagline}
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
          <Link href="/arrival" className="hover:text-emerald-700">
            {strings.nav.arrival}
          </Link>
          <Link href="/playbooks" className="hover:text-emerald-700">
            {strings.nav.guides}
          </Link>
          <Link href="/services" className="hover:text-emerald-700">
            {strings.nav.services}
          </Link>
          <Link href="/packages" className="hover:text-emerald-700">
            {strings.nav.packages}
          </Link>
          {user && (
            <Link href="/bookings" className="hover:text-emerald-700">
              {strings.nav.bookings}
            </Link>
          )}
          {user?.role === "SPECIALIST" && (
            <Link href="/specialist" className="hover:text-emerald-700">
              {strings.nav.dashboard}
            </Link>
          )}
          {user?.role === "ADMIN" && (
            <Link href="/admin" className="hover:text-emerald-700">
              {strings.nav.admin}
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-3">
          <LocaleSwitcher current={locale} />
          {user ? (
            <>
              <span className="hidden text-sm text-slate-600 sm:inline">
                {user.name}
              </span>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-slate-600 hover:text-emerald-700"
              >
                {strings.nav.login}
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                {strings.nav.signup}
              </Link>
            </>
          )}
        </div>
      </div>
      <nav className="flex flex-wrap gap-3 border-t border-emerald-50 px-4 py-2 text-sm font-medium text-slate-600 md:hidden">
        <Link href="/arrival" className="hover:text-emerald-700">
          {strings.nav.arrival}
        </Link>
        <Link href="/playbooks" className="hover:text-emerald-700">
          {strings.nav.guides}
        </Link>
        <Link href="/services" className="hover:text-emerald-700">
          {strings.nav.services}
        </Link>
        <Link href="/packages" className="hover:text-emerald-700">
          {strings.nav.packages}
        </Link>
        {user && (
          <Link href="/bookings" className="hover:text-emerald-700">
            {strings.nav.bookings}
          </Link>
        )}
        {user?.role === "SPECIALIST" && (
          <Link href="/specialist" className="hover:text-emerald-700">
            {strings.nav.dashboard}
          </Link>
        )}
        {user?.role === "ADMIN" && (
          <Link href="/admin" className="hover:text-emerald-700">
            {strings.nav.admin}
          </Link>
        )}
      </nav>
    </header>
  );
}
