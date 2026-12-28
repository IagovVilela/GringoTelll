"use client";

import Link from "next/link";
import type { NavLink } from "./HeaderNav";
import { LogoutButton } from "./LogoutButton";
import { useDisclosure } from "./useDisclosure";

export function AccountMenu({ name, links }: { name: string; links: NavLink[] }) {
  const { open, setOpen, rootRef, buttonRef } = useDisclosure();

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        className="gt-nav-link cursor-pointer gap-2"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="max-w-32 truncate">{name}</span>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M2 4l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-3 min-w-52 rounded-2xl border border-[var(--line)] bg-white p-2 shadow-[var(--shadow-lift)]">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center rounded-xl px-3 font-semibold hover:bg-[var(--brand-soft)]"
            >
              {link.label}
            </Link>
          ))}
          <LogoutButton />
        </div>
      )}
    </div>
  );
}
