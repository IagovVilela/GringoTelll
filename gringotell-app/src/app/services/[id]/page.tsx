import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { formatBRL } from "@/lib/config";
import { t, pickLocale, categoryDisplayName } from "@/lib/i18n";
import { Card } from "@/components/ui";
import { BookingForm } from "@/components/BookingForm";
import { Disclaimer } from "@/components/Disclaimer";
import { isServiceBookable } from "@/lib/catalog";
import { bookableSpecialistSelect } from "@/lib/specialist-profile";
import { liveSpecialistRating } from "@/lib/ratings";
import { ratingLabel } from "@/lib/format";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PersonAvatar } from "@/components/PersonAvatar";
import { getActiveCancellationPolicy } from "@/lib/policy";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locale = await getLocale();
  const service = await prisma.service.findUnique({ where: { id } });
  if (!service) return { title: locale === "pt" ? "Serviço" : "Service" };
  return { title: locale === "pt" ? service.title : service.titleEn };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  const locale = await getLocale();
  const strings = t(locale);
  const isPt = locale === "pt";

  const service = await prisma.service.findUnique({
    where: { id },
    include: {
      category: { select: { slug: true, name: true, nameEn: true } },
      specialist: { select: bookableSpecialistSelect },
    },
  });

  if (!service || !service.isActive || service.catalogStatus !== "ACTIVE") notFound();
  const bookable = isServiceBookable(service);
  const rating = await liveSpecialistRating(service.specialistId);
  const policy = await getActiveCancellationPolicy();

  const title = pickLocale(locale, service.title, service.titleEn);
  const description = pickLocale(locale, service.description, service.descriptionEn);

  return (
    <div className="gt-container grid min-w-0 gap-8 py-12 pb-28 lg:grid-cols-[1.2fr_0.8fr] lg:pb-12">
      <div className="min-w-0">
        <Breadcrumb
          items={[
            { href: "/services", label: strings.services.title },
            { label: title },
          ]}
        />
        <h1 className="gt-h1 mt-4">{title}</h1>
        <p className="mt-2 text-sm font-semibold text-[var(--brand)]">{categoryDisplayName(locale, service.category)}</p>
        <p className="mt-4 max-w-[68ch]">{description}</p>
        {service.scopeEn && (
          <p className="mt-3 text-sm">{pickLocale(locale, service.scopePt, service.scopeEn)}</p>
        )}
        {service.regulatoryLimitEn && (
          <p className="mt-2 text-sm text-[var(--warning)]">
            {pickLocale(locale, service.regulatoryLimitPt, service.regulatoryLimitEn)}
          </p>
        )}
        <div className="mt-4">
          <Disclaimer category={service.category.slug} locale={locale} />
        </div>

        <Card className="mt-6">
          <h2 className="gt-h3">{strings.services.yourSpecialist}</h2>
          <div className="mt-3 flex items-center gap-3">
            <PersonAvatar name={service.specialist.user.name} photoUrl={service.specialist.photoUrl} />
            <div>
              <Link href={`/specialists/${service.specialist.id}`} className="font-semibold text-[var(--brand)]">
                {service.specialist.user.name}
              </Link>
              <p className="text-sm text-[var(--muted)]">
                {ratingLabel(rating.ratingCount, rating.ratingAvg, locale)} · {service.specialist.languages}
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm">{service.specialist.bio}</p>
        </Card>
        <p className="mt-4 text-sm text-[var(--muted)]">{isPt ? policy.bodyPt : policy.bodyEn}</p>
      </div>

      <aside className="min-w-0 lg:sticky lg:top-[var(--header-h)] h-fit">
        <Card>
          <p className="text-sm text-[var(--muted)]">{isPt ? "Preço fechado" : "Closed price"}</p>
          <p className="mt-1 text-3xl font-bold">{formatBRL(service.priceCents, locale)}</p>
          <p className="mt-2 text-sm">
            {service.durationMin} {strings.services.minutes} · {service.specialist.user.name}
          </p>
          <div className="mt-4">
            {!user ? (
              <div>
                <p className="text-sm">{strings.services.loginToBook}</p>
                <Link href={`/login?next=/services/${service.id}`} className="gt-btn gt-btn-primary mt-4">
                  {isPt ? "Entrar para reservar" : "Log in to book"}
                </Link>
              </div>
            ) : user.role !== "FOREIGNER" ? (
              <p className="text-sm">{strings.services.foreignersOnly}</p>
            ) : !bookable ? (
              <p className="text-sm">
                {isPt
                  ? "Este serviço não está disponível para reserva agora."
                  : "This service is not bookable right now."}
              </p>
            ) : (
              <a href="#service-book" className="gt-btn gt-btn-primary">
                {isPt ? "Escolher dia e hora" : "Choose day and time"} · {formatBRL(service.priceCents, locale)}
              </a>
            )}
          </div>
        </Card>
      </aside>
      {user?.role === "FOREIGNER" && bookable && (
        <div id="service-book" className="min-w-0 lg:col-span-2">
          <h2 className="gt-h2 mb-4">{isPt ? "Escolher horário" : "Choose a time"}</h2>
          <BookingForm
            service={{
              id: service.id,
              title,
              priceCents: service.priceCents,
              durationMin: service.durationMin,
              specialistId: service.specialistId,
              specialist: { user: { name: service.specialist.user.name } },
            }}
          />
        </div>
      )}
      <div className="gt-mobile-bar lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold">{formatBRL(service.priceCents, locale)}</p>
          {!user ? (
            <Link href={`/login?next=/services/${service.id}`} className="gt-btn gt-btn-primary">
              {isPt ? "Entrar para reservar" : "Log in to book"}
            </Link>
          ) : user.role === "FOREIGNER" && bookable ? (
            <a href="#service-book" className="gt-btn gt-btn-primary">
              {isPt ? "Escolher horário" : "Choose a time"}
            </a>
          ) : (
            <span className="text-sm">{service.durationMin} min</span>
          )}
        </div>
      </div>
    </div>
  );
}
