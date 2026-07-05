import Link from "next/link";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";
import { Card } from "@/components/ui";
import { AuthForm } from "@/components/AuthForm";

export default async function LoginPage() {
  const locale = await getLocale();
  const strings = t(locale);

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <Card>
        <h1 className="text-2xl font-bold">{strings.auth.welcomeBack}</h1>
        <p className="mt-1 text-sm text-slate-600">{strings.auth.loginDesc}</p>
        <div className="mt-6">
          <AuthForm mode="login" />
        </div>
        <p className="mt-4 text-center text-sm text-slate-600">
          {strings.auth.noAccount}{" "}
          <Link href="/register" className="font-medium text-emerald-600">
            {strings.nav.signup}
          </Link>
        </p>
      </Card>
    </div>
  );
}
