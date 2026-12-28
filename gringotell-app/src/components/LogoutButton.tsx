"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";

export function LogoutButton() {
  const router = useRouter();
  const { strings } = useLocale();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="flex min-h-11 w-full cursor-pointer items-center rounded-xl px-3 font-semibold text-[var(--muted)] hover:bg-[var(--brand-soft)]"
    >
      {strings.nav.logout}
    </button>
  );
}
