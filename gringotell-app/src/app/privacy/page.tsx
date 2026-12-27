import Link from "next/link";
import { getLocale } from "@/lib/locale";

export default async function PrivacyPage() {
  const locale = await getLocale();
  const isPt = locale === "pt";

  if (isPt) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 prose prose-slate">
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 not-prose">
          Texto operacional do piloto. Requer revisão jurídica antes de publicação definitiva.
        </p>
        <h1>Política de Privacidade</h1>
        <p className="text-sm text-slate-500">Última atualização: dezembro de 2026</p>
        <h2>1. Dados que coletamos</h2>
        <p>
          O GringoTell coleta dados de conta, agendamentos, mensagens, lista de chegada,
          código de indicação e informações de pagamento processadas pelo Stripe.
          Especialistas enviam documento de identidade e, opcionalmente, vídeo de apresentação.
        </p>
        <h2>2. Documentos e vídeos</h2>
        <p>
          Documentos de identidade ficam em armazenamento privado e só podem ser abertos
          pelo próprio especialista e por administradores, com registro de acesso.
          Vídeos de apresentação podem aparecer no perfil público.
        </p>
        <h2>3. Dados de saúde em mensagens</h2>
        <p>
          Conversas podem incluir informações de saúde enviadas pelo cliente para organizar
          acompanhamento. Não use o chat para enviar prontuários completos. Esses dados
          servem apenas para executar o serviço contratado.
        </p>
        <h2>4. Fornecedores e transferência internacional</h2>
        <p>
          Usamos fornecedores como Stripe (pagamentos), Resend (e-mail) e hospedagem em nuvem.
          Alguns podem tratar dados fora do Brasil. A base legal e as cláusulas de transferência
          devem ser confirmadas na revisão jurídica.
        </p>
        <h2>5. Retenção</h2>
        <p>
          Mantemos dados da conta enquanto ela existir, registros de agendamento e auditoria
          pelo prazo necessário a obrigações legais e disputas, e documentos de verificação
          enquanto o especialista estiver ativo ou pelo prazo exigido. Prazos finais dependem
          de revisão jurídica.
        </p>
        <h2>6. LGPD</h2>
        <p>
          Você pode pedir acesso, correção, exclusão ou portabilidade. Contato:{" "}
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
      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 not-prose">
        Operational pilot text. Requires legal review before final publication.
      </p>
      <h1>Privacy Policy</h1>
      <p className="text-sm text-slate-500">Last updated: December 2026</p>
      <h2>1. Data we collect</h2>
      <p>
        GringoTell collects account data, bookings, messages, arrival lists, referral codes,
        and payment information processed by Stripe. Specialists upload an ID document and
        optionally an intro video.
      </p>
      <h2>2. Documents and videos</h2>
      <p>
        ID documents are stored privately and can be opened only by the specialist and
        administrators, with an access log. Intro videos may appear on the public profile.
      </p>
      <h2>3. Health data in messages</h2>
      <p>
        Chat may include health information the client shares to organize accompaniment.
        Do not send full medical records. This data is used only to deliver the booked service.
      </p>
      <h2>4. Vendors and international transfer</h2>
      <p>
        We use vendors such as Stripe (payments), Resend (email) and cloud hosting.
        Some may process data outside Brazil. Transfer clauses must be confirmed in legal review.
      </p>
      <h2>5. Retention</h2>
      <p>
        We keep account data while the account exists, booking and audit records for legal
        and dispute needs, and verification documents while the specialist is active or as
        required. Final retention periods depend on legal review.
      </p>
      <h2>6. LGPD</h2>
      <p>
        You may request access, correction, deletion or portability. Contact{" "}
        <a href="mailto:privacy@gringotell.com">privacy@gringotell.com</a>
      </p>
      <p>
        <Link href="/">← Back to home</Link>
      </p>
    </div>
  );
}
