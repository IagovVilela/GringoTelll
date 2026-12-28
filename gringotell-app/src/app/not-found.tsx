import Link from "next/link";
import { InterruptedRoute } from "@/components/route/InterruptedRoute";
import { getLocale } from "@/lib/locale";

export default async function NotFound() {
  const locale = await getLocale();
  const isPt = locale === "pt";
  return (
    <div className="gt-container max-w-3xl py-20">
      <InterruptedRoute
        heading="h1"
        title={isPt ? "Esta página não existe" : "This page does not exist"}
        description={
          isPt
            ? "O endereço pode ter mudado ou o conteúdo saiu do ar."
            : "The address may have changed, or the content was taken down."
        }
      >
        <Link href="/services" className="gt-btn gt-btn-primary">
          {isPt ? "Ver serviços e horários" : "See services and times"}
        </Link>
        <Link href="/" className="gt-btn gt-btn-secondary">
          {isPt ? "Ir para o início" : "Go to home"}
        </Link>
      </InterruptedRoute>
    </div>
  );
}
