import Link from "next/link";
import { getLocale } from "@/lib/locale";
import { getActiveCancellationPolicy } from "@/lib/policy";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Termos" : "Terms" };
}

export default async function TermsPage() {
  const locale = await getLocale();
  const isPt = locale === "pt";
  const policy = await getActiveCancellationPolicy();

  return (
    <div className="gt-container gt-legal py-12">
      <nav className="gt-legal-index text-sm">
        <p className="font-semibold">{isPt ? "Nesta página" : "On this page"}</p>
        <ul className="mt-3 space-y-2">
          <li><a href="#role">{isPt ? "Papel da plataforma" : "Platform role"}</a></li>
          <li><a href="#limits">{isPt ? "Limites" : "Limits"}</a></li>
          <li><a href="#cancel">{isPt ? "Cancelamento" : "Cancellation"}</a></li>
        </ul>
      </nav>
      <article>
      <h1 className="gt-h1">{isPt ? "Termos de uso" : "Terms of service"}</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {isPt ? "Atualizado em 28 de dezembro de 2026" : "Updated 28 December 2026"}
      </p>
      <section id="role" className="mt-8">
        <h2 className="gt-h2">{isPt ? "Papel da plataforma" : "Platform role"}</h2>
        <p className="mt-3 max-w-[68ch]">
          {isPt
            ? "O GringoTell conecta estrangeiros a especialistas brasileiros independentes. Facilitamos agendamento e pagamento. Não prestamos serviço médico, jurídico ou de imigração."
            : "GringoTell connects foreigners with independent Brazilian specialists. We facilitate booking and payment. We do not provide medical, legal, or immigration services."}
        </p>
      </section>
      <section id="limits" className="mt-8">
        <h2 className="gt-h2">{isPt ? "Limites" : "Limits"}</h2>
        <p className="mt-3 max-w-[68ch]">
          {isPt
            ? "O especialista acompanha e interpreta. Saúde não é diagnóstico. Burocracia não é assessoria jurídica. Moradia não garante imóvel."
            : "The specialist accompanies and interprets. Health help is not a diagnosis. Bureaucracy help is not legal advice. Housing help does not guarantee a property."}
        </p>
      </section>
      <section id="cancel" className="mt-8">
        <h2 className="gt-h2">{isPt ? policy.titlePt : policy.titleEn}</h2>
        <p className="mt-3 max-w-[68ch]">{isPt ? policy.bodyPt : policy.bodyEn}</p>
      </section>
      <p className="mt-8">
        <Link href="/">{isPt ? "Voltar ao início" : "Back to home"}</Link>
      </p>
      </article>
    </div>
  );
}
