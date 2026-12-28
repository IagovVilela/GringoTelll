import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { formatBRL } from "@/lib/config";
import { t, pickLocale, categoryDisplayName } from "@/lib/i18n";
import { Card, Badge } from "@/components/ui";
import { BookingForm } from "@/components/BookingForm";
import { Disclaimer } from "@/components/Disclaimer";
import { isServiceBookable } from "@/lib/catalog";
import { bookableSpecialistSelect } from "@/lib/specialist-profile";
import { liveSpecialistRating } from "@/lib/ratings";

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  const locale = await getLocale();
  const strings = t(locale);

  const service = await prisma.service.findUnique({
    where: { id },
    include: {
      category: { select: { slug: true, name: true, nameEn: true } },
      specialist: {
        select: bookableSpecialistSelect,
      },
    },
  });

  if (!service || !service.isActive || service.catalogStatus !== "ACTIVE") notFound();
  const bookable = isServiceBookable(service);
  const rating = await liveSpecialistRating(service.specialistId);

  const title = pickLocale(locale, service.title, service.titleEn);
  const description = pickLocale(
    locale,
    service.description,
    service.descriptionEn,
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link href="/services" className="text-sm text-emerald-600 hover:underline">
        ← {strings.services.back}
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div>
          <Badge variant="success">
            {categoryDisplayName(locale, service.category)}
          </Badge>
          <h1 className="mt-3 text-3xl font-bold">{title}</h1>
          <p className="mt-4 text-slate-600">{description}</p>
          {service.scopeEn && (
            <p className="mt-3 text-sm text-slate-600">
              {pickLocale(locale, service.scopePt, service.scopeEn)}
            </p>
          )}
          {service.regulatoryLimitEn && (
            <p className="mt-2 text-sm text-amber-800">
              {pickLocale(locale, service.regulatoryLimitPt, service.regulatoryLimitEn)}
            </p>
          )}

          <div className="mt-4">
            <Disclaimer category={service.category.slug} locale={locale} />
          </div>

          <Card className="mt-6">
            <h2 className="font-semibold">{strings.services.yourSpecialist}</h2>
            <p className="mt-2 text-lg">
              <a href={`/specialists/${service.specialist.id}`} className="text-emerald-700 hover:underline">
                {service.specialist.user.name}
              </a>
            </p>
            <p className="mt-1 text-sm text-slate-600">
              ★ {rating.ratingAvg.toFixed(1)} (
              {rating.ratingCount} {strings.services.reviews}) ·{" "}
              {service.specialist.languages}
            </p>
            <p className="mt-3 text-sm text-slate-600">{service.specialist.bio}</p>
          </Card>

          <div className="mt-4 flex gap-4 text-sm text-slate-600">
            <span>
              {service.durationMin} {strings.services.minutes}
            </span>
            <span className="font-semibold text-emerald-700">
              {formatBRL(service.priceCents)}
            </span>
          </div>
        </div>

        <Card>
          <h2 className="text-lg font-semibold">{strings.services.bookTitle}</h2>
          {!user ? (
            <div className="mt-4">
              <p className="text-sm text-slate-600">{strings.services.loginToBook}</p>
              <Link
                href="/login"
                className="mt-4 inline-block rounded-lg bg-emerald-600 px-6 py-2 text-white hover:bg-emerald-700"
              >
                {strings.services.loginBtn}
              </Link>
            </div>
          ) : user.role !== "FOREIGNER" ? (
            <p className="mt-4 text-sm text-slate-600">
              {strings.services.foreignersOnly}
            </p>
          ) : !bookable ? (
            <p className="mt-4 text-sm text-slate-600">
              {locale === "pt"
                ? "Este serviço não está disponível para reserva agora."
                : "This service is not bookable right now."}
            </p>
          ) : (
            <div className="mt-4">
              <BookingForm
                service={{
                  id: service.id,
                  title,
                  priceCents: service.priceCents,
                  durationMin: service.durationMin,
                  specialistId: service.specialistId,
                  specialist: {
                    user: { name: service.specialist.user.name },
                    ratingAvg: rating.ratingAvg,
                    ratingCount: rating.ratingCount,
                  },
                }}
              />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
