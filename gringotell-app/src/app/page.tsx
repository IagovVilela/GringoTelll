import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { APP_CONFIG, formatBRL } from "@/lib/config";
import { getLocale } from "@/lib/locale";
import { t, pickLocale } from "@/lib/i18n";
import { Card, Badge } from "@/components/ui";
import { isStripeConfigured } from "@/lib/stripe";
import { isDemoMode } from "@/lib/demo";
import { isServiceBookable } from "@/lib/catalog";
import { bookableSpecialistSelect } from "@/lib/specialist-profile";
import { isSpecialistBookable } from "@/lib/verification";

export default async function HomePage() {
  const locale = await getLocale();
  const strings = t(locale);
  const isPt = locale === "pt";

  const [playbookCount, verifiedSpecialists, featuredServices, packages] = await Promise.all([
    prisma.playbook.count({ where: { published: true } }),
    prisma.specialistProfile.findMany({
      where: {
        verificationStatus: "APPROVED",
        operationalStatus: "ACTIVE",
        availabilityRules: { some: {} },
        services: { some: { isActive: true, catalogStatus: "ACTIVE", isFeatured: true } },
        user: { isActive: true },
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
        availabilityRules: { select: { id: true } },
      },
    }),
    prisma.service.findMany({
      where: {
        isActive: true,
        isFeatured: true,
        catalogStatus: "ACTIVE",
        specialist: {
          verificationStatus: "APPROVED",
          operationalStatus: "ACTIVE",
          availabilityRules: { some: {} },
          categoryApprovals: { some: { status: "APPROVED" } },
        },
      },
      include: {
        category: true,
        specialist: {
          select: bookableSpecialistSelect,
        },
      },
      orderBy: { priceCents: "asc" },
    }),
    prisma.package.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);
  const bookableFeatured = featuredServices.filter(isServiceBookable);
  const specialistCount = verifiedSpecialists.filter(isSpecialistBookable).length;
  const featuredServiceCount = bookableFeatured.length;
  const featuredPreview = bookableFeatured.slice(0, 6);

  const tagline = isPt
    ? "Chegada acompanhada no Rio"
    : "Assisted arrival in Rio";

  return (
    <div>
      <section className="bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <Badge variant="success">
            <span className="bg-transparent text-emerald-100">
              {strings.home.pilot}: {APP_CONFIG.pilotCity}
            </span>
          </Badge>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight md:text-5xl">
            {tagline}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-emerald-50">{strings.home.heroDesc}</p>
          <p className="mt-3 max-w-2xl text-sm text-emerald-100">
            {isPt
              ? "Para estudantes, nômades e expatriados sem relocation. O especialista acompanha e traduz; não presta serviço médico, jurídico ou de imigração."
              : "For students, nomads and expats without relocation. The specialist accompanies and interprets; they do not provide medical, legal or immigration services."}
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/packages"
              className="rounded-lg bg-white px-6 py-3 font-medium text-emerald-700 hover:bg-emerald-50"
            >
              {strings.home.viewPackages}
            </Link>
            <Link
              href="/arrival"
              className="rounded-lg border border-white/40 px-6 py-3 font-medium text-white hover:bg-white/10"
            >
              {strings.nav.arrival}
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold">{isPt ? "Pacotes de chegada" : "Arrival packages"}</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {packages.map((pkg) => (
            <Card key={pkg.id}>
              <h3 className="text-lg font-semibold">{pickLocale(locale, pkg.title, pkg.titleEn)}</h3>
              <p className="mt-2 text-sm text-slate-600">
                {pickLocale(locale, pkg.description, pkg.descriptionEn)}
              </p>
              <p className="mt-4 text-xl font-bold text-emerald-700">{formatBRL(pkg.priceCents)}</p>
              <Link href={`/packages/${pkg.slug}`} className="mt-4 inline-block text-sm font-medium text-emerald-700">
                {strings.packages.bookNow}
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-2xl font-bold">{isPt ? "Serviços de chegada" : "Arrival services"}</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {featuredPreview.map((service) => (
              <Link key={service.id} href={`/services/${service.id}`}>
                <Card>
                  <p className="font-semibold">{pickLocale(locale, service.title, service.titleEn)}</p>
                  <p className="mt-2 text-sm text-slate-600">{formatBRL(service.priceCents)}</p>
                </Card>
              </Link>
            ))}
          </div>
          {featuredPreview.length === 0 && (
            <p className="mt-4 text-slate-600">
              {isPt
                ? "Ainda não há especialistas disponíveis neste recorte. Veja os guias gratuitos."
                : "No specialists are currently available in this slice. Read the free guides."}
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <p className="text-3xl font-bold text-emerald-600">{playbookCount}</p>
            <p className="mt-1 font-medium">{strings.home.statPlaybooks}</p>
          </Card>
          <Card>
            <p className="text-3xl font-bold text-emerald-600">{featuredServiceCount}</p>
            <p className="mt-1 font-medium">{isPt ? "Serviços em destaque" : "Featured services"}</p>
          </Card>
          <Card>
            <p className="text-3xl font-bold text-emerald-600">{specialistCount}</p>
            <p className="mt-1 font-medium">{strings.home.statSpecialists}</p>
          </Card>
        </div>
        <p className="mt-6 text-sm text-slate-600">
          {isStripeConfigured()
            ? isPt
              ? "Pagamento com cartão via Stripe, cobrado só depois do aceite do especialista."
              : "Card payment via Stripe, charged only after the specialist accepts."
            : isDemoMode()
              ? isPt
                ? "Ambiente de demonstração: reservas locais não são vendas reais."
                : "Demo environment: local bookings are not real sales."
              : isPt
                ? "Pagamentos ainda não estão ativos."
                : "Payments are not active yet."}
        </p>
      </section>
    </div>
  );
}
