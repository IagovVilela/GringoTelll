import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { formatBRL } from "@/lib/config";
import { pickLocale } from "@/lib/i18n";
import { PackageBookingForm } from "@/components/PackageBookingForm";
import { getActiveCancellationPolicy } from "@/lib/policy";
import { HOUSING_SERVICE_TITLE_EN, PACKAGE_CATEGORY } from "@/lib/catalog";
import { isSpecialistBookable } from "@/lib/verification";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PersonAvatar } from "@/components/PersonAvatar";
import { CheckItem } from "@/components/CheckItem";
import { formatDuration } from "@/lib/format";
import { RouteMotif } from "@/components/route/RouteMotif";
import { SceneMedia } from "@/components/SceneMedia";
import { packageScene, packageSceneName } from "@/lib/media";
import { splitList } from "@/lib/packages";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await getLocale();
  const pkg = await prisma.package.findUnique({ where: { slug } });
  if (!pkg) return { title: locale === "pt" ? "Pacote" : "Package" };
  return { title: locale === "pt" ? pkg.title : pkg.titleEn };
}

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
        photoUrl: true,
        user: { select: { name: true, isDemo: true } },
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
  const title = pickLocale(locale, pkg.title, pkg.titleEn);

  const price = formatBRL(pkg.priceCents, locale);
  const totalTime = formatDuration(pkg.steps.reduce((sum, step) => sum + step.durationMin, 0));
  const includes = splitList(pickLocale(locale, pkg.includesPt, pkg.includesEn), ";");
  const excludes = splitList(pickLocale(locale, pkg.excludesPt, pkg.excludesEn), ",");
  const scene = packageScene(pkg.slug);
  const loginHref = `/login?next=/packages/${pkg.slug}`;

  return (
    <div className="gt-container grid min-w-0 gap-x-16 gap-y-12 pb-12 pt-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:pb-24">
      <div className="min-w-0">
        <Breadcrumb items={[{ href: "/packages", label: isPt ? "Pacotes" : "Packages" }, { label: title }]} />
        <h1 className="gt-display mt-2">{title}</h1>
        <p className="gt-lead mt-5 max-w-[56ch]">{pickLocale(locale, pkg.description, pkg.descriptionEn)}</p>

        {scene && (
          <ViewTransition name={packageSceneName(pkg.slug)} share="gt-morph" default="none">
            <div className="mt-9">
              <SceneMedia
                scene={scene}
                eager
                className="aspect-video rounded-[var(--radius-lg)]"
                sizes="(min-width: 1024px) 660px, 100vw"
              />
            </div>
          </ViewTransition>
        )}

        <section className="mt-14">
          <h2 className="gt-h2">{isPt ? "A rota deste pacote" : "This package's route"}</h2>
          <ol className="gt-route-steps mt-8">
            {pkg.steps.map((step) => (
              <li key={step.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <h3 className="text-xl font-bold tracking-tight">
                    {pickLocale(locale, step.title, step.titleEn)}
                  </h3>
                  <p className="font-semibold">{formatDuration(step.durationMin)}</p>
                </div>
                <p className="mt-1.5 max-w-[60ch] text-[var(--muted)]">
                  {pickLocale(locale, step.description, step.descriptionEn)}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {housingService && (
          <p className="mt-8 max-w-[62ch]">
            {isPt
              ? "A moradia usa o serviço de acompanhamento e tradução no aluguel, também vendido avulso: "
              : "Housing uses the rental accompaniment and interpretation service, also sold on its own: "}
            <Link
              href={`/services/${housingService.id}`}
              className="font-semibold text-[var(--brand)] underline"
            >
              {pickLocale(locale, housingService.title, housingService.titleEn)},{" "}
              {formatBRL(housingService.priceCents, locale)}
            </Link>
          </p>
        )}

        <div className="mt-14 grid gap-10 sm:grid-cols-2">
          <section>
            <h2 className="gt-h3">{isPt ? "Incluído" : "Included"}</h2>
            <ul className="mt-4 space-y-3">
              {includes.map((item) => (
                <CheckItem key={item}>{item}</CheckItem>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="gt-h3">{isPt ? "Não incluído" : "Not included"}</h2>
            <ul className="mt-4 space-y-3">
              {excludes.map((item) => (
                <CheckItem key={item} out>
                  {item}
                </CheckItem>
              ))}
            </ul>
          </section>
        </div>

        <section className="mt-14">
          <h2 className="gt-h2">{isPt ? "Quem pode acompanhar" : "Who can go with you"}</h2>
          {specialists.length === 0 && (
            <p className="mt-4 text-[var(--muted)]">
              {isPt ? "Nenhum especialista disponível agora." : "No specialist is available right now."}
            </p>
          )}
          <ul className="mt-5">
            {specialists.map((item) => (
              <li key={item.id} className="flex items-center gap-4 border-t border-[var(--line)] py-5">
                <PersonAvatar name={item.user.name} photoUrl={item.photoUrl} size={60} />
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link href={`/specialists/${item.id}`} className="gt-link">
                      {item.user.name}
                    </Link>
                    {item.user.isDemo && (
                      <span className="gt-demo-tag">
                        {isPt ? "Perfil de demonstração" : "Demo profile"}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[var(--muted)]">{item.languages}</p>
                  <p className="text-[var(--muted)]">
                    {item.neighborhoods}
                    {!item.user.isDemo &&
                      (isPt ? ". Identidade e vídeo verificados" : ". Identity and video verified")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14">
          <h2 className="gt-h2">{pickLocale(locale, policy.titlePt, policy.titleEn)}</h2>
          <p className="mt-4 max-w-[66ch]">{pickLocale(locale, policy.bodyPt, policy.bodyEn)}</p>
        </section>
      </div>

      <aside className="hidden h-fit min-w-0 lg:sticky lg:top-[calc(var(--header-h)+8px)] lg:block">
        <div className="gt-package shadow-[var(--shadow-lift)]">
          <p className="gt-soft">{isPt ? "Total do pacote" : "Package total"}</p>
          <p className="gt-price mt-2">{price}</p>
          <dl className="mt-6">
            {[
              [isPt ? "Encontros" : "Meetings", String(pkg.steps.length)],
              [isPt ? "Tempo com o especialista" : "Time with the specialist", totalTime],
              [
                isPt ? "Taxa do GringoTell" : "GringoTell fee",
                isPt ? "Incluída" : "Included",
              ],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-t border-[var(--line)] py-3">
                <dt className="gt-soft">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5">
            {!user ? (
              <Link href={loginHref} className="gt-btn gt-btn-primary w-full">
                {isPt ? "Entrar para reservar" : "Log in to book"}
              </Link>
            ) : user.role !== "FOREIGNER" ? (
              <p>{isPt ? "Somente clientes podem reservar." : "Only clients can book."}</p>
            ) : specialists.length === 0 ? (
              <p>{isPt ? "Nenhum especialista disponível." : "No specialist available."}</p>
            ) : (
              <a href="#package-book" className="gt-btn gt-btn-primary w-full">
                {isPt ? "Escolher especialista e horário" : "Choose specialist and time"}
              </a>
            )}
          </div>
        </div>
      </aside>

      {user?.role === "FOREIGNER" && specialists.length > 0 && (
        <div id="package-book" className="min-w-0 border-t border-[var(--line)] pt-12 lg:col-span-2">
          <RouteMotif
            className="mb-10 max-w-[720px]"
            locale={locale}
            label={isPt ? "Etapas da reserva" : "Booking steps"}
            milestones={[
              { id: "package", label: isPt ? "Pacote" : "Package", state: "done" },
              { id: "time", label: isPt ? "Horário" : "Time", state: "current" },
              { id: "payment", label: isPt ? "Pagamento" : "Payment", state: "pending" },
              { id: "confirmation", label: isPt ? "Confirmação" : "Confirmation", state: "pending" },
            ]}
          />
          <h2 className="gt-title mb-8">{isPt ? "Escolha o primeiro encontro" : "Choose the first meeting"}</h2>
          <PackageBookingForm
            slug={pkg.slug}
            priceCents={pkg.priceCents}
            specialists={specialists.map((item) => ({ id: item.id, name: item.user.name }))}
          />
        </div>
      )}

      {(!user || user.role === "FOREIGNER") && specialists.length > 0 && (
        <div className="gt-mobile-bar -mx-4 lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <p>
              <strong className="block text-xl leading-tight">{price}</strong>
              <span className="text-sm text-[var(--muted)]">
                {pkg.steps.length} {isPt ? "encontros" : "meetings"}
              </span>
            </p>
            {!user ? (
              <Link href={loginHref} className="gt-btn gt-btn-primary">
                {isPt ? "Entrar para reservar" : "Log in to book"}
              </Link>
            ) : (
              <a href="#package-book" className="gt-btn gt-btn-primary">
                {isPt ? "Reservar" : "Book"}
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
