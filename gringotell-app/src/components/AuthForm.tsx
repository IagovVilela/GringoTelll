"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { MaskedInput } from "@/components/MaskedInput";
import { announceNavigation } from "@/components/route/PageTransition";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const router = useRouter();
  const { locale, strings } = useLocale();
  const s = strings.auth;
  const isPt = locale === "pt";
  const [error, setError] = useState("");
  const [wrongField, setWrongField] = useState<"credentials" | "email" | "terms" | null>(null);
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<"FOREIGNER" | "SPECIALIST">("FOREIGNER");
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setWrongField(null);

    const element = e.currentTarget;
    const form = new FormData(element);
    if (mode === "register" && form.get("terms") !== "on") {
      setLoading(false);
      setWrongField("terms");
      element.querySelector<HTMLElement>("[name=terms]")?.focus();
      setError(isPt ? "Aceite os termos e a privacidade para criar a conta." : "Accept the terms and privacy policy to create an account.");
      return;
    }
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
            phone: selectedRole === "SPECIALIST" ? (form.get("phone") as string) : undefined,
          }
        : {}),
    };

    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (!res.ok) {
        if (mode === "login" && res.status === 401) {
          setWrongField("credentials");
          setError(isPt ? "E-mail ou senha não conferem." : "The email or password is not right.");
          element.querySelector<HTMLElement>("[name=password]")?.focus();
          return;
        }
        if (mode === "register" && res.status === 409) {
          setWrongField("email");
          setError(isPt ? "Já existe uma conta com este e-mail." : "There is already an account with this email.");
          element.querySelector<HTMLElement>("[name=email]")?.focus();
          return;
        }
        setError(data.error ?? s.errorGeneric);
        return;
      }

      const target =
        next && next.startsWith("/")
          ? next
          : data.user.role === "ADMIN"
            ? "/admin"
            : data.user.role === "SPECIALIST"
              ? "/specialist"
              : "/services";
      announceNavigation(target);
      router.push(target);
      router.refresh();
    } catch {
      setError(
        isPt
          ? "A conexão caiu. Seus dados continuam no formulário: tente de novo."
          : "The connection dropped. Your details are still in the form: try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  function fieldError(...fields: (typeof wrongField)[]) {
    return fields.includes(wrongField) && wrongField !== null
      ? { "aria-invalid": true, "aria-describedby": "auth-error" }
      : {};
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {mode === "register" && (
        <>
          <div>
            <label className="mb-1 block text-sm font-semibold" htmlFor="name">
              {s.fullName}
            </label>
            <input id="name" name="name" required autoComplete="name" className="gt-input" />
          </div>
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">{s.iAm}</legend>
            <select
              name="role"
              value={role}
              onChange={(e) => setRole(e.target.value as "FOREIGNER" | "SPECIALIST")}
              className="gt-select"
            >
              <option value="FOREIGNER">{s.foreigner}</option>
              <option value="SPECIALIST">{s.specialist}</option>
            </select>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {role === "SPECIALIST"
                ? isPt
                  ? "Especialista: você envia documento e vídeo para verificação antes de aparecer no catálogo."
                  : "Specialist: you send a document and video for verification before appearing in the catalog."
                : isPt
                  ? "Cliente: você reserva serviços e pacotes no Rio."
                  : "Client: you book services and packages in Rio."}
            </p>
          </fieldset>
          {role === "SPECIALIST" && (
            <div>
              <label className="mb-1 block text-sm font-semibold">{s.phoneWhatsApp}</label>
              <MaskedInput mask="phone" name="phone" required placeholder={s.phonePlaceholder} className="gt-input" />
              <p className="mt-1 text-xs text-[var(--muted)]">{s.phoneHint}</p>
            </div>
          )}
          <div>
            <label className="mb-1 block text-sm font-semibold" htmlFor="nationality">{s.nationality}</label>
            <input id="nationality" name="nationality" placeholder={s.nationalityPlaceholder} className="gt-input" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold" htmlFor="referralCode">{s.referralCode}</label>
            <input id="referralCode" name="referralCode" placeholder={s.referralPlaceholder} className="gt-input" />
          </div>
        </>
      )}

      <div>
        <label className="mb-1 block text-sm font-semibold" htmlFor="email">
          {s.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="gt-input"
          {...fieldError("credentials", "email")}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-semibold" htmlFor="password">
          {s.password}
        </label>
        <div className="flex gap-2">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            className="gt-input"
            {...fieldError("credentials")}
          />
          <button type="button" className="gt-btn gt-btn-secondary" onClick={() => setShowPassword((value) => !value)}>
            {showPassword ? (isPt ? "Ocultar" : "Hide") : isPt ? "Mostrar" : "Show"}
          </button>
        </div>
        <p className="mt-1 text-xs text-[var(--muted)]">
          {isPt ? "Mínimo de 8 caracteres." : "At least 8 characters."}
        </p>
      </div>

      {mode === "register" && (
        <label className="flex items-start gap-2 text-sm">
          <input name="terms" type="checkbox" className="mt-0.5 h-5 w-5" {...fieldError("terms")} />
          <span>
            {isPt ? "Li e aceito os " : "I have read and accept the "}
            <a href="/terms">{isPt ? "termos" : "terms"}</a>
            {isPt ? " e a " : " and "}
            <a href="/privacy">{isPt ? "privacidade" : "privacy policy"}</a>.
          </span>
        </label>
      )}

      {error && (
        <p id="auth-error" className="rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      )}

      <button type="submit" disabled={loading} className="gt-btn gt-btn-primary w-full">
        {loading ? s.wait : mode === "login" ? s.loginBtn : s.createAccount}
      </button>
    </form>
  );
}
