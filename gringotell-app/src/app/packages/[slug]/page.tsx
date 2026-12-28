import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { formatBRL } from "@/lib/config";
import { pickLocale } from "@/lib/i18n";
import { Card } from "@/components/ui";
import { PackageBookingForm } from "@/components/PackageBookingForm";
import { getActiveCancellationPolicy } from "@/lib/policy";
import { HOUSING_SERVICE_TITLE_EN, PACKAGE_CATEGORY } from "@/lib/catalog";
import { isSpecialistBookable } from "@/lib/verification";

export default async function PackageDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getLocale();
  const user = await getCurrentUser();
  const pkg = await prisma.package.findUnique({
    where: { slug },
    include: { steps: { orderBy: { sortOrder: "asc" } } },
  });
  if (!pkg || !pkg.isActive) notFound();

  const requiredCategory = PACKAGE_CATEGORY[pkg.slug];
  const specialists = (
    await prisma.specialistProfile.findMany({
      where: {
        verificationStatus: "APPROVED",
        operationalStatus: "ACTIVE",
        availabilityRules: { some: {} },
        ...(requiredCategory
          ? {
              categoryApprovals: {
                some: { status: "APPROVED", category: { slug: requiredCategory } },
              },
            }
          : {}),
      },
      select: {
        id: true,
        verificationStatus: true,
        operationalStatus: true,
        idDocumentPath: true,
        idDocumentUrl: true,
        videoIntroUrl: true,
        idVerifiedAt: true,
        videoVerifiedAt: true,
        languages: true,
        neighborhoods: true,
        user: { select: { name: true } },
        availabilityRules: { select: { id: true } },
      },
    })
  ).filter(isSpecialistBookable);

  const housingService =
    pkg.slug === "first-30-days"
      ? await prisma.service.findFirst({
          where: {
            titleEn: HOUSING_SERVICE_TITLE_EN,
            catalogStatus: "ACTIVE",
            isActive: true,
          },
        })
      : null;

  const policy = await getActiveCancellationPolicy();
  const isPt = locale === "pt";

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link href="/packages" className="text-sm text-emerald-700">
        ← {isPt ? "Pacotes" : "Packages"}
      </Link>
      <h1 className="mt-4 text-3xl font-bold">{pickLocale(locale, pkg.title, pkg.titleEn)}</h1>
      <p className="mt-3 text-slate-600">{pickLocale(locale, pkg.description, pkg.descriptionEn)}</p>
      <p className="mt-4 text-2xl font-bold text-emerald-700">{formatBRL(pkg.priceCents)}</p>
      <p className="text-sm text-slate-500">{pickLocale(locale, pkg.durationLabelPt, pkg.durationLabelEn)}</p>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <Card>
          <h2 className="font-semibold">{isPt ? "Inclui" : "Includes"}</h2>
          <p className="mt-2 text-sm text-slate-600">{pickLocale(locale, pkg.includesPt, pkg.includesEn)}</p>
        </Card>
        <Card>
          <h2 className="font-semibold">{isPt ? "Não inclui" : "Does not include"}</h2>
          <p className="mt-2 text-sm text-slate-600">{pickLocale(locale, pkg.excludesPt, pkg.excludesEn)}</p>
        </Card>
      </div>

      <Card className="mt-6">
        <h2 className="font-semibold">{isPt ? "Etapas" : "Steps"}</h2>
        <ol className="mt-3 space-y-2 text-sm">
          {pkg.steps.map((step) => (
            <li key={step.id}>
              {pickLocale(locale, step.title, step.titleEn)} · {step.durationMin} min
              <span className="block text-slate-500">
                {pickLocale(locale, step.description, step.descriptionEn)}
              </span>
            </li>
          ))}
        </ol>
      </Card>

      {housingService && (
        <Card className="mt-6">
          <h2 className="font-semibold">{isPt ? "Moradia neste pacote" : "Housing in this package"}</h2>
          <p className="mt-2 text-sm text-slate-600">
            {isPt
              ? "A etapa de moradia usa o serviço existente de acompanhamento e tradução no aluguel. É acompanhamento e tradução, sem garantia de encontrar imóvel e sem análise jurídica."
              : "The housing step uses the existing rental accompaniment and interpretation service. It is accompaniment and interpretation, with no guarantee of finding a property and no legal analysis."}
          </p>
          <Link href={`/services/${housingService.id}`} className="mt-3 inline-block text-sm text-emerald-700 underline">
            {pickLocale(locale, housingService.title, housingService.titleEn)} · {formatBRL(housingService.priceCents)}
          </Link>
        </Card>
      )}

      <Card className="mt-6">
        <h2 className="font-semibold">{isPt ? "Especialistas" : "Specialists"}</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {specialists.map((item) => (
            <li key={item.id}>
              <Link href={`/specialists/${item.id}`} className="text-emerald-700 underline">
                {item.user.name}
              </Link>
              {" · "}
              {item.languages}
              {item.neighborhoods ? ` · ${item.neighborhoods}` : ""}
              {" · "}
              {isPt ? "Identidade e vídeo verificados" : "Identity and video verified"}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-6">
        <h2 className="font-semibold">{pickLocale(locale, policy.titlePt, policy.titleEn)}</h2>
        <p className="mt-2 text-sm text-slate-600">{pickLocale(locale, policy.bodyPt, policy.bodyEn)}</p>
      </Card>

      <Card className="mt-6">
        {!user ? (
          <Link href="/login" className="text-emerald-700">
            {isPt ? "Entre para reservar" : "Log in to book"}
          </Link>
        ) : user.role !== "FOREIGNER" ? (
          <p>{isPt ? "Somente clientes podem reservar." : "Only clients can book."}</p>
        ) : specialists.length === 0 ? (
          <p>{isPt ? "Nenhum especialista verificado disponível." : "No verified specialist available."}</p>
        ) : (
          <PackageBookingForm
            slug={pkg.slug}
            priceCents={pkg.priceCents}
            specialists={specialists.map((item) => ({ id: item.id, name: item.user.name }))}
          />
        )}
      </Card>
    </div>
  );
}
