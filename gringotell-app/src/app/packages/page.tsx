import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { formatBRL } from "@/lib/config";
import { t } from "@/lib/i18n";
import { Card } from "@/components/ui";

const PACKAGES = [
  {
    slug: "first-3-days",
    titleEn: "First 3 Days",
    titlePt: "Primeiros 3 Dias",
    descriptionEn:
      "CPF + bank account + SIM card + grocery tour with a dedicated specialist.",
    descriptionPt:
      "CPF + conta bancária + chip + tour no mercado com especialista dedicado.",
    priceCents: 55000,
    includesEn: ["CPF guidance", "Bank account", "SIM setup", "Grocery tour"],
    includesPt: ["Orientação CPF", "Conta bancária", "Configuração chip", "Tour no mercado"],
  },
  {
    slug: "first-30-days",
    titleEn: "First 30 Days",
    titlePt: "Primeiros 30 Dias",
    descriptionEn:
      "Complete newcomer onboarding: CPF, bank, SIM, first doctor visit, and a full-day neighborhood navigator.",
    descriptionPt:
      "Onboarding completo: CPF, banco, chip, primeira consulta médica e navegador de bairro por um dia.",
    priceCents: 180000,
    includesEn: [
      "Everything in First 3 Days",
      "Health insurance guidance",
      "Doctor appointment + accompaniment",
      "Full-day neighborhood navigator",
    ],
    includesPt: [
      "Tudo do Primeiros 3 Dias",
      "Orientação sobre convênio",
      "Consulta médica + acompanhamento",
      "Navegador de bairro por um dia",
    ],
    featured: true,
  },
  {
    slug: "health-setup",
    titleEn: "Health Setup",
    titlePt: "Configuração de Saúde",
    descriptionEn:
      "Understand insurance options, book your first appointment, and get accompanied to the clinic.",
    descriptionPt:
      "Entenda opções de convênio, agende sua primeira consulta e seja acompanhado à clínica.",
    priceCents: 40000,
    includesEn: [
      "Insurance explanation",
      "Doctor booking",
      "Clinic accompaniment",
    ],
    includesPt: [
      "Explicação de convênio",
      "Agendamento médico",
      "Acompanhamento à clínica",
    ],
  },
];

export default async function PackagesPage() {
  const locale = await getLocale();
  const strings = t(locale);
  const isPt = locale === "pt";

  const packageServices = await prisma.service.findMany({
    where: {
      titleEn: { contains: "First 30 Days" },
      isActive: true,
    },
    take: 1,
  });

  const first30ServiceId = packageServices[0]?.id;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-bold">{strings.packages.title}</h1>
      <p className="mt-2 max-w-2xl text-slate-600">{strings.packages.subtitle}</p>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {PACKAGES.map((pkg) => {
          const title = isPt ? pkg.titlePt : pkg.titleEn;
          const description = isPt ? pkg.descriptionPt : pkg.descriptionEn;
          const includes = isPt ? pkg.includesPt : pkg.includesEn;

          return (
            <Card
              key={pkg.slug}
              className={`relative flex flex-col ${
                pkg.featured ? "border-emerald-400 ring-2 ring-emerald-100" : ""
              }`}
            >
              {pkg.featured && (
                <span className="absolute -top-3 left-4 rounded-full bg-emerald-600 px-3 py-0.5 text-xs font-medium text-white">
                  {strings.packages.mostPopular}
                </span>
              )}
              <h2 className="text-xl font-semibold">{title}</h2>
              <p className="mt-2 flex-1 text-sm text-slate-600">{description}</p>
              <ul className="mt-4 space-y-1 text-sm text-slate-700">
                {includes.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="text-emerald-600">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-2xl font-bold text-emerald-700">
                {formatBRL(pkg.priceCents)}
              </p>
              {pkg.slug === "first-30-days" && first30ServiceId ? (
                <Link
                  href={`/services/${first30ServiceId}`}
                  className="mt-4 block rounded-lg bg-emerald-600 py-2.5 text-center font-medium text-white hover:bg-emerald-700"
                >
                  {strings.packages.bookNow}
                </Link>
              ) : (
                <Link
                  href="/services"
                  className="mt-4 block rounded-lg border border-emerald-600 py-2.5 text-center font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  {strings.packages.viewServices}
                </Link>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
