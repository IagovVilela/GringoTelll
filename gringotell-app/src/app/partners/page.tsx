import Link from "next/link";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";
import { Card } from "@/components/ui";

const PARTNER_TYPES = [
  {
    titleEn: "Universities",
    titlePt: "Universidades",
    descriptionEn:
      "Share free arrival guides with international students and introduce verified accompaniment when they land in Rio.",
    descriptionPt:
      "Compartilhe guias gratuitos de chegada com estudantes internacionais e apresente acompanhamento verificado quando chegarem ao Rio.",
    targets: ["PUC-Rio", "UFRJ", "FGV", "COPPEAD"],
  },
  {
    titleEn: "Coworkings",
    titlePt: "Coworkings",
    descriptionEn:
      "A simple referral link for members who just arrived and need help with CPF, bank, SIM and first appointments.",
    descriptionPt:
      "Um link simples de indicação para membros recém-chegados que precisam de ajuda com CPF, banco, chip e primeiras consultas.",
    targets: ["Selina", "WeWork", "Outpost Club"],
  },
  {
    titleEn: "Companies",
    titlePt: "Empresas",
    descriptionEn:
      "Talk to us about supporting international hires during their first weeks in Rio. Corporate billing is not available in this pilot.",
    descriptionPt:
      "Fale conosco sobre apoiar contratações internacionais nas primeiras semanas no Rio. Cobrança corporativa não está disponível neste piloto.",
    targets: [
      "Startups with remote intl. team",
      "Multinationals",
      "Embassies",
    ],
    targetsPt: ["Startups com time internacional", "Multinacionais", "Embaixadas"],
  },
];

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
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold">{strings.partners.title}</h1>
      <p className="mt-2 text-slate-600">{strings.partners.subtitle}</p>

      <Card className="mt-8 bg-emerald-50 border-emerald-200">
        <h2 className="font-semibold text-emerald-900">{strings.partners.whyPartner}</h2>
        <ul className="mt-3 space-y-2 text-sm text-emerald-800">
          {whyPartnerItems.map((item) => (
            <li key={item}>✓ {item}</li>
          ))}
        </ul>
      </Card>

      <div className="mt-10 space-y-6">
        {PARTNER_TYPES.map((type) => (
          <Card key={type.titleEn}>
            <h2 className="text-lg font-semibold">
              {isPt ? type.titlePt : type.titleEn}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {isPt ? type.descriptionPt : type.descriptionEn}
            </p>
            <p className="mt-3 text-xs text-slate-500">
              {(isPt && type.targetsPt ? type.targetsPt : type.targets).join(", ")}
            </p>
          </Card>
        ))}
      </div>

      <Card className="mt-10 text-center">
        <h2 className="text-lg font-semibold">{strings.partners.interested}</h2>
        <p className="mt-2 text-sm text-slate-600">{strings.partners.contactDesc}</p>
        <a
          href="mailto:partners@gringotell.com?subject=Partnership%20inquiry"
          className="mt-4 inline-block rounded-lg bg-emerald-600 px-6 py-2.5 font-medium text-white hover:bg-emerald-700"
        >
          partners@gringotell.com
        </a>
      </Card>

      <div className="mt-8 text-center">
        <Link href="/" className="text-sm text-emerald-600 hover:underline">
          ← {strings.partners.backHome}
        </Link>
      </div>
    </div>
  );
}
