import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatBRL } from "@/lib/config";
import { getLocale } from "@/lib/locale";
import { t, pickLocale, categoryDisplayName } from "@/lib/i18n";
import { EmptyState } from "@/components/ui";
import { isServiceBookable } from "@/lib/catalog";
import { bookableSpecialistSelect } from "@/lib/specialist-profile";
import { liveRatingsBySpecialist } from "@/lib/ratings";
import { ratingLabel, formatDateTime } from "@/lib/format";
import { PersonAvatar } from "@/components/PersonAvatar";
import { listAvailableSlots } from "@/lib/scheduling";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Serviços" : "Services" };
}

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    q?: string;
    language?: string;
    neighborhood?: string;
    maxPrice?: string;
    duration?: string;
    sort?: string;
  }>;
}) {
  const locale = await getLocale();
  const strings = t(locale);
  const isPt = locale === "pt";
  const { category, q, language, neighborhood, maxPrice, duration, sort } = await searchParams;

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
      catalogStatus: "ACTIVE",
      ...(category ? { category: { slug: category, isActive: true } } : {}),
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
        select: { ...bookableSpecialistSelect, user: { select: { name: true, isDemo: true } } },
      },
    },
    orderBy: locale === "pt" ? { title: "asc" } : { titleEn: "asc" },
  });

  const query = q?.trim().toLowerCase() ?? "";
  let bookableServices = services.filter(isServiceBookable).filter((service) => {
    if (query) {
      const haystack =
        `${service.title} ${service.titleEn} ${service.description} ${service.descriptionEn} ${service.specialist.user.name}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (language && !service.specialist.languages.toLowerCase().includes(language.toLowerCase())) return false;
    if (neighborhood && !service.specialist.neighborhoods.toLowerCase().includes(neighborhood.toLowerCase())) {
      return false;
    }
    if (maxPrice && service.priceCents > Number(maxPrice) * 100) return false;
    if (duration && service.durationMin > Number(duration)) return false;
    return true;
  });

  if (sort === "price") bookableServices = [...bookableServices].sort((a, b) => a.priceCents - b.priceCents);
  if (sort === "duration") bookableServices = [...bookableServices].sort((a, b) => a.durationMin - b.durationMin);

  const ratings = await liveRatingsBySpecialist(bookableServices.map((service) => service.specialistId));
  const nextSlots = new Map<string, string>();
  const uniqueSpecialists = [...new Set(bookableServices.map((service) => `${service.specialistId}:${service.durationMin}`))];
  await Promise.all(
    uniqueSpecialists.map(async (key) => {
      const [specialistId, durationMin] = key.split(":");
      const slots = await listAvailableSlots({
        specialistId,
        durationMin: Number(durationMin),
        from: new Date(),
        days: 14,
      });
      if (slots[0]) nextSlots.set(key, slots[0].toISOString());
    }),
  );

  const languages = [...new Set(services.flatMap((service) => service.specialist.languages.split(",").map((item) => item.trim()).filter(Boolean)))];
  const neighborhoods = [...new Set(services.flatMap((service) => service.specialist.neighborhoods.split(",").map((item) => item.trim()).filter(Boolean)))];
  const hasFilters = Boolean(category || q || language || neighborhood || maxPrice || duration || sort);

  function href(next: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const merged = { category, q, language, neighborhood, maxPrice, duration, sort, ...next };
    Object.entries(merged).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    const queryString = params.toString();
    return queryString ? `/services?${queryString}` : "/services";
  }

  return (
    <div className="gt-container py-12">
      <h1 className="gt-h1">{strings.services.title}</h1>
      <p className="mt-2 text-[var(--muted)]">{strings.services.subtitle}</p>
      <p className="mt-2 text-sm">
        {bookableServices.length}{" "}
        {isPt ? (bookableServices.length === 1 ? "serviço" : "serviços") : bookableServices.length === 1 ? "service" : "services"}
      </p>
      <form action="/services" className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {category && <input type="hidden" name="category" value={category} />}
        <div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="service-search">
            {isPt ? "Buscar" : "Search"}
          </label>
          <input id="service-search" name="q" defaultValue={q} className="gt-input" placeholder={isPt ? "CPF, banco, clínica" : "CPF, bank, clinic"} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="language">
            {isPt ? "Idioma" : "Language"}
          </label>
          <select id="language" name="language" defaultValue={language ?? ""} className="gt-select">
            <option value="">{isPt ? "Todos" : "All"}</option>
            {languages.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="neighborhood">
            {isPt ? "Bairro" : "Neighborhood"}
          </label>
          <select id="neighborhood" name="neighborhood" defaultValue={neighborhood ?? ""} className="gt-select">
            <option value="">{isPt ? "Todos" : "All"}</option>
            {neighborhoods.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="sort">
            {isPt ? "Ordenar" : "Sort"}
          </label>
          <select id="sort" name="sort" defaultValue={sort ?? ""} className="gt-select">
            <option value="">{isPt ? "Nome" : "Name"}</option>
            <option value="price">{isPt ? "Menor preço" : "Lowest price"}</option>
            <option value="duration">{isPt ? "Menor duração" : "Shortest duration"}</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="maxPrice">
            {isPt ? "Preço máximo (R$)" : "Max price (R$)"}
          </label>
          <input id="maxPrice" name="maxPrice" type="number" min="0" defaultValue={maxPrice} className="gt-input" />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="duration">
            {isPt ? "Duração máxima (min)" : "Max duration (min)"}
          </label>
          <input id="duration" name="duration" type="number" min="0" defaultValue={duration} className="gt-input" />
        </div>
        <div className="flex items-end gap-2">
          <button className="gt-btn gt-btn-primary" type="submit">
            {isPt ? "Filtrar" : "Filter"}
          </button>
          {hasFilters && (
            <Link href="/services" className="gt-btn gt-btn-secondary">
              {isPt ? "Limpar" : "Clear"}
            </Link>
          )}
        </div>
      </form>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={href({ category: undefined })} className={`gt-chip ${!category ? "is-active" : ""}`}>
          {strings.services.all}
        </Link>
        {visibleCategories.map((cat) => (
          <Link
            key={cat.id}
            href={href({ category: cat.slug })}
            className={`gt-chip ${category === cat.slug ? "is-active" : ""}`}
          >
            {categoryDisplayName(locale, cat)}
          </Link>
        ))}
      </div>

      <div className="mt-8">
        {bookableServices.map((service) => {
          const rating = ratings.get(service.specialistId);
          const next = nextSlots.get(`${service.specialistId}:${service.durationMin}`);
          return (
            <Link key={service.id} href={`/services/${service.id}`} className="gt-scan-row no-underline">
              <div className="flex items-start gap-3">
                <PersonAvatar name={service.specialist.user.name} photoUrl={service.specialist.photoUrl} />
                <div>
                  <p className="text-sm font-semibold text-[var(--brand)]">{categoryDisplayName(locale, service.category)}</p>
                  <h2 className="mt-1 font-semibold">{pickLocale(locale, service.title, service.titleEn)}</h2>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                    {service.specialist.user.name}
                    {service.specialist.user.isDemo && (
                      <span className="gt-demo-tag">{isPt ? "Perfil de demonstração" : "Demo profile"}</span>
                    )}
                  </p>
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {service.specialist.languages}
                    {service.specialist.neighborhoods ? ` · ${service.specialist.neighborhoods}` : ""}
                  </p>
                  <p className="mt-1 text-sm">
                    {service.durationMin} min · {ratingLabel(rating?.ratingCount ?? 0, rating?.ratingAvg ?? 0, locale)}
                  </p>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {next
                      ? `${isPt ? "Próximo horário" : "Next time"}: ${formatDateTime(next, locale)}`
                      : isPt
                        ? "Sem horário nos próximos 14 dias"
                        : "No time in the next 14 days"}
                  </p>
                </div>
              </div>
              <p className="text-xl font-bold">{formatBRL(service.priceCents, locale)}</p>
            </Link>
          );
        })}
      </div>

      {bookableServices.length === 0 && (
        <div className="mt-8">
          <EmptyState
            title={category ? strings.services.emptyCategory : strings.services.empty}
            actionHref="/playbooks"
            actionLabel={strings.services.readGuides}
          />
        </div>
      )}
    </div>
  );
}
