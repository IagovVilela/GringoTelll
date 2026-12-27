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
import { PACKAGE_CATEGORY } from "@/lib/catalog";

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
  const specialists = await prisma.specialistProfile.findMany({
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
    select: { id: true, user: { select: { name: true } } },
  });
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
            </li>
          ))}
        </ol>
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
        ) : (
          <PackageBookingForm
            slug={pkg.slug}
            durationMin={pkg.steps[0]?.durationMin ?? 120}
            specialists={specialists.map((item) => ({ id: item.id, name: item.user.name }))}
          />
        )}
      </Card>
    </div>
  );
}
