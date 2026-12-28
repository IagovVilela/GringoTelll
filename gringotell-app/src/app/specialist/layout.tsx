import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";

export default async function SpecialistLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const locale = await getLocale();
  const isPt = locale === "pt";
  if (!user) {
    return (
      <div className="gt-container py-16">
        <h1 className="gt-h2">{isPt ? "Entre para continuar" : "Log in to continue"}</h1>
        <Link href="/login?next=/specialist" className="gt-btn gt-btn-primary mt-6">
          {isPt ? "Entrar" : "Log in"}
        </Link>
      </div>
    );
  }
  if (user.role !== "SPECIALIST") {
    return (
      <div className="gt-container py-16">
        <h1 className="gt-h2">{isPt ? "Permissão negada" : "Permission denied"}</h1>
        <p className="mt-3">
          {isPt
            ? "Esta área é só para contas de especialista."
            : "This area is only for specialist accounts."}
        </p>
        <Link href="/" className="gt-btn gt-btn-primary mt-6">
          {isPt ? "Voltar ao início" : "Back to home"}
        </Link>
      </div>
    );
  }
  return children;
}
