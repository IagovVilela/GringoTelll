import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatBRL } from "@/lib/config";
import { getLocale } from "@/lib/locale";
import { t, pickLocale, categoryDisplayName } from "@/lib/i18n";
import { Card, Badge } from "@/components/ui";
import { isServiceBookable } from "@/lib/catalog";
import { bookableSpecialistSelect } from "@/lib/specialist-profile";
import { liveRatingsBySpecialist } from "@/lib/ratings";

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const locale = await getLocale();
  const strings = t(locale);
  const { category } = await searchParams;

  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  const offeredCategoryIds = new Set(
    (
      await prisma.service.findMany({
        where: {
          isActive: true,
          catalogStatus: "ACTIVE",
          specialist: {
            verificationStatus: "APPROVED",
            operationalStatus: "ACTIVE",
            city: "Rio de Janeiro",
          },
        },
        select: { categoryId: true },
      })
    ).map((service) => service.categoryId),
  );
  const visibleCategories = categories.filter((cat) => offeredCategoryIds.has(cat.id));

  const services = await prisma.service.findMany({
    where: {
      isActive: true,
      catalogStatus: category ? "ACTIVE" : undefined,
      ...(category
        ? { category: { slug: category, isActive: true } }
        : { isFeatured: true, catalogStatus: "ACTIVE" }),
      specialist: {
        verificationStatus: "APPROVED",
        operationalStatus: "ACTIVE",
        city: "Rio de Janeiro",
        availabilityRules: { some: {} },
      },
    },
    include: {
      category: { select: { slug: true, name: true, nameEn: true } },
      specialist: {
        select: bookableSpecialistSelect,
      },
    },
    orderBy: locale === "pt" ? { title: "asc" } : { titleEn: "asc" },
  });
  const bookableServices = services.filter(isServiceBookable);
  const ratings = await liveRatingsBySpecialist(
    bookableServices.map((service) => service.specialistId),
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-bold">{strings.services.title}</h1>
      <p className="mt-2 text-slate-600">{strings.services.subtitle}</p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          href="/services"
          className={`rounded-full px-4 py-1.5 text-sm font-medium ${
            !category
              ? "bg-emerald-600 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          {strings.services.all}
        </Link>
        {visibleCategories.map((cat) => (
          <Link
            key={cat.id}
            href={`/services?category=${cat.slug}`}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              category === cat.slug
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {categoryDisplayName(locale, cat)}
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {bookableServices.map((service) => (
          <Link key={service.id} href={`/services/${service.id}`}>
            <Card className="h-full transition hover:border-emerald-300 hover:shadow-md">
              <Badge variant="success">
                {categoryDisplayName(locale, service.category)}
              </Badge>
              <h2 className="mt-3 font-semibold text-slate-900">
                {pickLocale(locale, service.title, service.titleEn)}
              </h2>
              <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                {pickLocale(locale, service.description, service.descriptionEn)}
              </p>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-slate-500">
                  {service.specialist.user.name} · ★{" "}
                  {(ratings.get(service.specialistId)?.ratingAvg ?? 0).toFixed(1)}
                </span>
                <span className="font-semibold text-emerald-700">
                  {formatBRL(service.priceCents)}
                </span>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      {bookableServices.length === 0 && (
        <div className="mt-8 text-center">
          <p className="text-slate-500">
            {category ? strings.services.emptyCategory : strings.services.empty}
          </p>
          {category && (
            <Link
              href="/playbooks"
              className="mt-4 inline-block text-sm font-medium text-emerald-600 underline"
            >
              {strings.services.readGuides}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
