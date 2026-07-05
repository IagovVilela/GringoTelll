import Link from "next/link";
import { getLocale } from "@/lib/locale";

export default async function TermsPage() {
  const locale = await getLocale();
  const isPt = locale === "pt";

  if (isPt) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 prose prose-slate">
        <h1>Termos de Uso</h1>
        <p className="text-sm text-slate-500">Última atualização: julho de 2026</p>
        <h2>1. Papel da plataforma</h2>
        <p>
          O GringoTell é um marketplace que conecta estrangeiros a especialistas
          brasileiros independentes. Facilitamos agendamentos e pagamentos, mas
          não prestamos serviços médicos, jurídicos ou de imigração diretamente.
        </p>
        <h2>2. Aviso sobre saúde</h2>
        <p>
          Assistentes de saúde facilitam agendamentos e tradução. Não são
          profissionais médicos licenciados, salvo indicação explícita.
        </p>
        <h2>3. Burocracia e imigração</h2>
        <p>
          Orientação informativa e acompanhamento não constituem assessoria
          jurídica. Para vistos e RNM, consulte um advogado licenciado.
        </p>
        <p>
          <Link href="/">← Voltar ao início</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 prose prose-slate">
      <h1>Terms of Service</h1>
      <p className="text-sm text-slate-500">Last updated: July 2026</p>
      <h2>1. Platform role</h2>
      <p>
        GringoTell is a marketplace connecting foreigners with independent
        Brazilian specialists. We facilitate bookings and payments but do not
        directly provide medical, legal, or immigration services.
      </p>
      <h2>2. Health services disclaimer</h2>
      <p>
        Health assistants facilitate appointments and translation. They are not
        licensed medical professionals unless explicitly stated.
      </p>
      <h2>3. Bureaucracy and immigration</h2>
      <p>
        Informational guidance is not legal advice. For visa and RNM matters,
        consult a licensed attorney.
      </p>
      <p>
        <Link href="/">← Back to home</Link>
      </p>
    </div>
  );
}
