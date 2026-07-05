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
      className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50"
    >
      {strings.nav.logout}
    </button>
  );
}
