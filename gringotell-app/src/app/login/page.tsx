import Link from "next/link";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";
import { Card } from "@/components/ui";
import { AuthForm } from "@/components/AuthForm";
import { LogoGringoTell } from "@/components/brand/LogoGringoTell";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Entrar" : "Log in" };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const locale = await getLocale();
  const strings = t(locale);
  const { next } = await searchParams;
  const isPt = locale === "pt";

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <Card>
        <LogoGringoTell size={52} />
        <h1 className="gt-h2 mt-5">{strings.auth.welcomeBack}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">{strings.auth.loginDesc}</p>
        <div className="mt-6">
          <AuthForm mode="login" next={next} />
        </div>
        <p className="mt-4 text-center text-sm">
          <Link href="/recover">{isPt ? "Esqueci a senha" : "Forgot password"}</Link>
        </p>
        <p className="mt-4 text-center text-sm text-[var(--muted)]">
          {strings.auth.noAccount}{" "}
          <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-medium text-[var(--brand)]">
            {strings.nav.signup}
          </Link>
        </p>
      </Card>
    </div>
  );
}
