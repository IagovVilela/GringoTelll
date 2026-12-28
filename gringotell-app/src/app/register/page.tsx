import Link from "next/link";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";
import { Card } from "@/components/ui";
import { AuthForm } from "@/components/AuthForm";
import { LogoGringoTell } from "@/components/brand/LogoGringoTell";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Criar conta" : "Sign up" };
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const locale = await getLocale();
  const strings = t(locale);
  const { next } = await searchParams;

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <Card>
        <LogoGringoTell size={52} />
        <h1 className="gt-h2 mt-5">{strings.auth.join}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">{strings.auth.registerDesc}</p>
        <div className="mt-6">
          <AuthForm mode="register" next={next} />
        </div>
        <p className="mt-4 text-center text-sm text-[var(--muted)]">
          {strings.auth.hasAccount}{" "}
          <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-medium text-[var(--brand)]">
            {strings.nav.login}
          </Link>
        </p>
      </Card>
    </div>
  );
}
