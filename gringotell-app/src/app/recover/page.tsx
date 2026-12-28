import Link from "next/link";
import { getLocale } from "@/lib/locale";
import { APP_CONFIG } from "@/lib/config";
import { Card } from "@/components/ui";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Recuperar senha" : "Recover password" };
}

export default async function RecoverPage() {
  const locale = await getLocale();
  const isPt = locale === "pt";

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <Card>
        <h1 className="gt-h2">{isPt ? "Recuperar senha" : "Recover password"}</h1>
        <p className="mt-3 text-sm">
          {isPt
            ? "Ainda não há redefinição automática. Fale com o suporte pelo WhatsApp ou e-mail e informe o e-mail da conta."
            : "Automatic reset is not available yet. Contact support on WhatsApp or email and include the account email."}
        </p>
        <a
          className="gt-btn gt-btn-primary mt-6"
          href={`https://wa.me/${APP_CONFIG.whatsappNumber.replace(/\D/g, "")}`}
        >
          WhatsApp
        </a>
        <p className="mt-4 text-sm">
          <Link href="/login">{isPt ? "Voltar ao login" : "Back to login"}</Link>
        </p>
      </Card>
    </div>
  );
}
