import Link from "next/link";
import { getLocale } from "@/lib/locale";

export default async function PrivacyPage() {
  const locale = await getLocale();
  const isPt = locale === "pt";

  if (isPt) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 prose prose-slate">
        <h1>Política de Privacidade</h1>
        <p className="text-sm text-slate-500">Última atualização: julho de 2026</p>
        <h2>1. Dados que coletamos</h2>
        <p>
          O GringoTell coleta informações de conta (nome, e-mail, nacionalidade),
          detalhes de agendamentos, informações de pagamento (processadas pelo
          Stripe) e mensagens trocadas na plataforma.
        </p>
        <h2>2. Como usamos seus dados</h2>
        <ul>
          <li>Conectar estrangeiros a especialistas verificados</li>
          <li>Processar agendamentos e pagamentos</li>
          <li>Enviar e-mails transacionais sobre seus agendamentos</li>
          <li>Melhorar nossos serviços e segurança</li>
        </ul>
        <h2>3. Conformidade com a LGPD</h2>
        <p>
          Cumprimos a Lei Geral de Proteção de Dados. Você tem direito de
          acessar, corrigir, excluir ou portar seus dados. Contato:{" "}
          <a href="mailto:privacy@gringotell.com">privacy@gringotell.com</a>
        </p>
        <p>
          <Link href="/">← Voltar ao início</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 prose prose-slate">
      <h1>Privacy Policy</h1>
      <p className="text-sm text-slate-500">Last updated: July 2026</p>
      <h2>1. Data we collect</h2>
      <p>
        GringoTell collects account information (name, email, nationality),
        booking details, payment information (processed by Stripe), and messages
        exchanged through our platform.
      </p>
      <h2>2. How we use your data</h2>
      <ul>
        <li>To connect foreigners with verified specialists</li>
        <li>To process bookings and payments</li>
        <li>To send transactional emails about your bookings</li>
        <li>To improve our services and safety</li>
      </ul>
      <h2>3. LGPD compliance (Brazil)</h2>
      <p>
        We comply with Brazil&apos;s General Data Protection Law. You have the
        right to access, correct, delete, or port your personal data. Contact{" "}
        <a href="mailto:privacy@gringotell.com">privacy@gringotell.com</a>
      </p>
      <p>
        <Link href="/">← Back to home</Link>
      </p>
    </div>
  );
}
