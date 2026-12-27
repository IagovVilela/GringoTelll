"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { MaskedInput } from "@/components/MaskedInput";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const { strings } = useLocale();
  const s = strings.auth;
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<"FOREIGNER" | "SPECIALIST">("FOREIGNER");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const form = new FormData(e.currentTarget);
    const selectedRole = (form.get("role") as string) ?? "FOREIGNER";
    const body = {
      email: form.get("email"),
      password: form.get("password"),
      ...(mode === "register"
        ? {
            name: form.get("name"),
            role: selectedRole,
            nationality: form.get("nationality") || undefined,
            referralCode: form.get("referralCode") || undefined,
            phone:
              selectedRole === "SPECIALIST"
                ? (form.get("phone") as string)
                : undefined,
          }
        : {}),
    };

    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? s.errorGeneric);
      return;
    }

    if (data.user.role === "ADMIN") router.push("/admin");
    else if (data.user.role === "SPECIALIST") router.push("/specialist");
    else router.push("/services");

    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {mode === "register" && (
        <>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              {s.fullName}
            </label>
            <input
              name="name"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              {s.iAm}
            </label>
            <select
              name="role"
              value={role}
              onChange={(e) =>
                setRole(e.target.value as "FOREIGNER" | "SPECIALIST")
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              <option value="FOREIGNER">{s.foreigner}</option>
              <option value="SPECIALIST">{s.specialist}</option>
            </select>
          </div>
          {role === "SPECIALIST" && (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                {s.phoneWhatsApp}
              </label>
              <MaskedInput
                mask="phone"
                name="phone"
                required
                placeholder={s.phonePlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              <p className="mt-1 text-xs text-slate-500">{s.phoneHint}</p>
            </div>
          )}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              {s.nationality}
            </label>
            <input
              name="nationality"
              placeholder={s.nationalityPlaceholder}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              {s.referralCode}
            </label>
            <input
              name="referralCode"
              placeholder={s.referralPlaceholder}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
        </>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          {s.email}
        </label>
        <input
          name="email"
          type="email"
          required
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          {s.password}
        </label>
        <input
          name="password"
          type="password"
          required
          minLength={8}
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
        />
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {loading
          ? s.wait
          : mode === "login"
            ? s.loginBtn
            : s.createAccount}
      </button>
    </form>
  );
}
