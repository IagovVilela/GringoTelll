import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { APP_CONFIG } from "@/lib/config";
import { t } from "@/lib/i18n";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { AccountMenu } from "./AccountMenu";
import { HeaderNav } from "./HeaderNav";
import { MobileMenu } from "./MobileMenu";
import { LogoGringoTell } from "./brand/LogoGringoTell";

function accountLinks(
  role: string,
  labels: { bookings: string; admin: string; dashboard: string },
) {
  const bookings = { href: "/bookings", label: labels.bookings };
  if (role === "ADMIN") return [{ href: "/admin", label: labels.admin }, bookings];
  if (role === "SPECIALIST") return [{ href: "/specialist", label: labels.dashboard }, bookings];
  return [bookings];
}

export async function Header() {
  const user = await getCurrentUser();
  const locale = await getLocale();
  const strings = t(locale);
  const isPt = locale === "pt";

  const links = [
    { href: "/services", label: strings.nav.services },
    { href: "/packages", label: strings.nav.packages },
    { href: "/specialists", label: isPt ? "Especialistas" : "Specialists" },
    { href: "/playbooks", label: strings.nav.guides },
    { href: "/arrival", label: strings.nav.arrival },
  ];
  const account = user ? accountLinks(user.role, strings.nav) : [];
  const canBook = !user || user.role === "FOREIGNER";
  const cta = { href: "/services", label: isPt ? "Ver horários" : "See times" };

  return (
    <header className="gt-header">
      <div className="gt-container">
        <div className="gt-pill">
          <Link href="/" className="flex min-h-11 items-center gap-2.5 no-underline">
            <LogoGringoTell state="hover" />
            <span className="text-lg font-bold tracking-tight">{APP_CONFIG.name}</span>
          </Link>

          <HeaderNav links={links} label={isPt ? "Principal" : "Main"} />

          <div className="flex items-center gap-1">
            <span className="hidden sm:inline-flex">
              <LocaleSwitcher current={locale} />
            </span>
            {user ? (
              <span className="hidden sm:block">
                <AccountMenu name={user.name} links={account} />
              </span>
            ) : (
              <span className="hidden sm:block">
                <Link href="/login" className="gt-nav-link">
                  {strings.nav.login}
                </Link>
              </span>
            )}
            {canBook && (
              <Link href={cta.href} className="gt-btn gt-btn-primary whitespace-nowrap">
                {cta.label}
              </Link>
            )}
            <MobileMenu
              links={links}
              account={account}
              userName={user?.name}
              loginLabel={strings.nav.login}
              signupLabel={strings.nav.signup}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
