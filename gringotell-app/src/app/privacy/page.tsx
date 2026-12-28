import Link from "next/link";
import { getLocale } from "@/lib/locale";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Privacidade" : "Privacy" };
}

export default async function PrivacyPage() {
  const locale = await getLocale();
  const isPt = locale === "pt";

  return (
    <div className="gt-container py-12">
      <p className="rounded-lg bg-[var(--warning-soft)] px-4 py-3 text-sm text-[var(--warning)]">
        {isPt
          ? "Texto operacional do piloto. Requer revisão jurídica antes de publicação definitiva."
          : "Operational pilot text. Requires legal review before final publication."}
      </p>
      <div className="gt-legal mt-8">
        <nav className="gt-legal-index text-sm">
          <p className="font-semibold">{isPt ? "Nesta página" : "On this page"}</p>
          <ul className="mt-3 space-y-2">
            <li><a href="#collect">{isPt ? "Dados" : "Data"}</a></li>
            <li><a href="#docs">{isPt ? "Documentos" : "Documents"}</a></li>
            <li><a href="#health">{isPt ? "Saúde" : "Health"}</a></li>
            <li><a href="#lgpd">LGPD</a></li>
          </ul>
        </nav>
        <article>
      <h1 className="gt-h1">{isPt ? "Política de Privacidade" : "Privacy Policy"}</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {isPt ? "Atualizado em dezembro de 2026" : "Updated December 2026"}
      </p>
      <p className="mt-4 max-w-[68ch]">
        {isPt
          ? "Resumo: coletamos o necessário para conta, reserva, pagamento e verificação. Documentos de identidade ficam privados."
          : "Summary: we collect what is needed for account, booking, payment, and verification. Identity documents stay private."}
      </p>
      <section id="collect" className="mt-8">
        <h2 className="gt-h2">{isPt ? "1. Dados que coletamos" : "1. Data we collect"}</h2>
        <p className="mt-3 max-w-[68ch]">
          {isPt
            ? "O GringoTell coleta dados de conta, agendamentos, mensagens, lista de chegada, código de indicação e informações de pagamento processadas pelo Stripe. Especialistas enviam documento de identidade e, opcionalmente, vídeo de apresentação."
            : "GringoTell collects account data, bookings, messages, arrival lists, referral codes, and payment information processed by Stripe. Specialists upload an ID document and optionally an intro video."}
        </p>
      </section>
      <section id="docs" className="mt-8">
        <h2 className="gt-h2">{isPt ? "2. Documentos e vídeos" : "2. Documents and videos"}</h2>
        <p className="mt-3 max-w-[68ch]">
          {isPt
            ? "Documentos de identidade ficam em armazenamento privado e só podem ser abertos pelo próprio especialista e por administradores, com registro de acesso. Vídeos de apresentação podem aparecer no perfil público."
            : "ID documents are stored privately and can be opened only by the specialist and administrators, with an access log. Intro videos may appear on the public profile."}
        </p>
      </section>
      <section id="health" className="mt-8">
        <h2 className="gt-h2">{isPt ? "3. Dados de saúde em mensagens" : "3. Health data in messages"}</h2>
        <p className="mt-3 max-w-[68ch]">
          {isPt
            ? "Conversas podem incluir informações de saúde enviadas pelo cliente para organizar acompanhamento. Não use o chat para enviar prontuários completos. Esses dados servem apenas para executar o serviço contratado."
            : "Chat may include health information the client shares to organize accompaniment. Do not send full medical records. This data is used only to deliver the booked service."}
        </p>
      </section>
      <section className="mt-8">
        <h2 className="gt-h2">{isPt ? "4. Fornecedores" : "4. Vendors"}</h2>
        <p className="mt-3 max-w-[68ch]">
          {isPt
            ? "Usamos fornecedores como Stripe (pagamentos), Resend (e-mail) e hospedagem em nuvem. Alguns podem tratar dados fora do Brasil. A base legal e as cláusulas de transferência devem ser confirmadas na revisão jurídica."
            : "We use vendors such as Stripe (payments), Resend (email) and cloud hosting. Some may process data outside Brazil. Transfer clauses must be confirmed in legal review."}
        </p>
      </section>
      <section className="mt-8">
        <h2 className="gt-h2">{isPt ? "5. Retenção" : "5. Retention"}</h2>
        <p className="mt-3 max-w-[68ch]">
          {isPt
            ? "Mantemos dados da conta enquanto ela existir, registros de agendamento e auditoria pelo prazo necessário a obrigações legais e disputas, e documentos de verificação enquanto o especialista estiver ativo ou pelo prazo exigido."
            : "We keep account data while the account exists, booking and audit records for legal and dispute needs, and verification documents while the specialist is active or as required."}
        </p>
      </section>
      <section id="lgpd" className="mt-8">
        <h2 className="gt-h2">LGPD</h2>
        <p className="mt-3 max-w-[68ch]">
          {isPt ? "Você pode pedir acesso, correção, exclusão ou portabilidade. Controlador/contato: " : "You may request access, correction, deletion or portability. Controller contact: "}
          <a href="mailto:privacy@gringotell.com">privacy@gringotell.com</a>
        </p>
      </section>
      <p className="mt-8">
        <Link href="/">{isPt ? "Voltar ao início" : "Back to home"}</Link>
      </p>
        </article>
      </div>
    </div>
  );
}
