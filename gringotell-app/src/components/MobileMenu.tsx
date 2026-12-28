"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { isActivePath, type NavLink } from "./HeaderNav";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { LogoutButton } from "./LogoutButton";
import { useDisclosure } from "./useDisclosure";

export function MobileMenu({
  links,
  account,
  userName,
  loginLabel,
  signupLabel,
}: {
  links: NavLink[];
  account: NavLink[];
  userName?: string;
  loginLabel: string;
  signupLabel: string;
}) {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const pathname = usePathname();
  const { open, setOpen, rootRef, buttonRef } = useDisclosure();
  const close = () => setOpen(false);

  return (
    <div ref={rootRef} className="min-[1100px]:hidden">
      <button
        ref={buttonRef}
        type="button"
        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--brand-soft)]"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? (isPt ? "Fechar menu" : "Close menu") : isPt ? "Abrir menu" : "Open menu"}
        onClick={() => setOpen(!open)}
      >
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {open ? <path d="M5 5l12 12M17 5L5 17" /> : <path d="M3 7h16M3 15h16" />}
        </svg>
      </button>
      {open && (
        <div id="mobile-menu" className="gt-menu-panel">
          <form action="/services" role="search" className="flex gap-2">
            <label className="sr-only" htmlFor="menu-search">
              {isPt ? "Buscar serviço" : "Search services"}
            </label>
            <input
              id="menu-search"
              name="q"
              className="gt-input"
              placeholder={isPt ? "CPF, banco, clínica" : "CPF, bank, clinic"}
            />
            <button type="submit" className="gt-btn gt-btn-secondary">
              {isPt ? "Buscar" : "Search"}
            </button>
          </form>
          <nav aria-label={isPt ? "Menu" : "Menu"} className="mt-3">
            {[...links, ...account].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={close}
                aria-current={isActivePath(pathname, link.href) ? "page" : undefined}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <LocaleSwitcher current={locale} />
            {userName ? (
              <div className="flex items-center gap-3">
                <span className="text-sm text-[var(--muted)]">{userName}</span>
                <LogoutButton />
              </div>
            ) : (
              <div className="flex gap-2">
                <Link href="/login" onClick={close} className="gt-btn gt-btn-secondary">
                  {loginLabel}
                </Link>
                <Link href="/register" onClick={close} className="gt-btn gt-btn-secondary">
                  {signupLabel}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
