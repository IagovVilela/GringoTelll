import Link from "next/link";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Parceiros" : "Partners" };
}

export default async function PartnersPage() {
  const locale = await getLocale();
  const strings = t(locale);
  const isPt = locale === "pt";

  const whyPartnerItems = isPt
    ? [
        "Guias gratuitos para recém-chegados",
        "Acompanhamento verificado no Rio, quando a pessoa quiser contratar",
        "Código simples de indicação para atribuir origem",
        "Sem desconto, white-label ou revenue share neste ciclo",
      ]
    : [
        "Free guides for newcomers",
        "Verified Rio accompaniment when someone chooses to book",
        "A simple referral code to attribute origin",
        "No discounts, white-label or revenue share in this cycle",
      ];

  return (
    <div className="gt-container max-w-4xl py-12">
      <h1 className="gt-h1">{strings.partners.title}</h1>
      <p className="mt-2 text-[var(--muted)]">{strings.partners.subtitle}</p>

      <section className="mt-10">
        <h2 className="gt-h2">{strings.partners.whyPartner}</h2>
        <ul className="mt-4 max-w-[68ch] space-y-2">
          {whyPartnerItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="gt-h2">{isPt ? "Especialistas" : "Specialists"}</h2>
        <p className="mt-3 max-w-[68ch]">
          {isPt
            ? "O cadastro de especialista exige documento, vídeo e aprovação. A comissão da plataforma neste piloto é 20%, já incluída no preço pago pelo cliente."
            : "Specialist signup requires a document, a video, and approval. The platform commission in this pilot is 20%, already included in the price the client pays."}
        </p>
        <Link href="/register" className="gt-btn gt-btn-primary mt-4">
          {isPt ? "Cadastrar como especialista" : "Sign up as a specialist"}
        </Link>
      </section>

      <section className="mt-10">
        <h2 className="gt-h2">{strings.partners.interested}</h2>
        <p className="mt-3 max-w-[68ch] text-[var(--muted)]">{strings.partners.contactDesc}</p>
        <a href="mailto:partners@gringotell.com?subject=Partnership%20inquiry" className="gt-btn gt-btn-secondary mt-4">
          partners@gringotell.com
        </a>
      </section>
    </div>
  );
}
