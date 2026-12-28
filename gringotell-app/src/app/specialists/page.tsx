import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { isSpecialistBookable } from "@/lib/verification";
import { liveRatingsBySpecialist } from "@/lib/ratings";
import { isServiceBookable } from "@/lib/catalog";
import { formatBRL } from "@/lib/config";
import { formatShortDateTime, ratingLabel } from "@/lib/format";
import { listAvailableSlots } from "@/lib/scheduling";
import { bookableSpecialistSelect } from "@/lib/specialist-profile";
import { EmptyState } from "@/components/ui";
import { PersonAvatar } from "@/components/PersonAvatar";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Especialistas" : "Specialists" };
}

export default async function SpecialistsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; language?: string; neighborhood?: string }>;
}) {
  const locale = await getLocale();
  const isPt = locale === "pt";
  const { q, language, neighborhood } = await searchParams;
  const profiles = await prisma.specialistProfile.findMany({
    where: {
      verificationStatus: "APPROVED",
      operationalStatus: "ACTIVE",
      availabilityRules: { some: {} },
      user: { isActive: true },
    },
    select: {
      id: true,
      languages: true,
      neighborhoods: true,
      photoUrl: true,
      verificationStatus: true,
      operationalStatus: true,
      idDocumentPath: true,
      idDocumentUrl: true,
      videoIntroUrl: true,
      idVerifiedAt: true,
      videoVerifiedAt: true,
      availabilityRules: { select: { id: true } },
      user: { select: { name: true, isDemo: true } },
    },
    orderBy: { user: { name: "asc" } },
  });
  const query = q?.trim().toLowerCase() ?? "";
  const bookable = profiles.filter(isSpecialistBookable).filter((item) => {
    if (query && !`${item.user.name} ${item.languages} ${item.neighborhoods}`.toLowerCase().includes(query)) {
      return false;
    }
    if (language && !item.languages.toLowerCase().includes(language.toLowerCase())) return false;
    if (neighborhood && !item.neighborhoods.toLowerCase().includes(neighborhood.toLowerCase())) return false;
    return true;
  });
  const ids = bookable.map((item) => item.id);
  const [ratings, services] = await Promise.all([
    liveRatingsBySpecialist(ids),
    prisma.service.findMany({
      where: { specialistId: { in: ids }, isActive: true, catalogStatus: "ACTIVE" },
      include: { specialist: { select: bookableSpecialistSelect } },
      orderBy: { priceCents: "asc" },
    }),
  ]);
  // The cheapest service each person can really be booked for, and its next open time.
  const offers = new Map(
    await Promise.all(
      ids.map(async (id) => {
        const service = services.filter(isServiceBookable).find((item) => item.specialistId === id);
        if (!service) return [id, null] as const;
        const [next] = await listAvailableSlots({
          specialistId: id,
          durationMin: service.durationMin,
          from: new Date(),
          days: 14,
        });
        return [id, { priceCents: service.priceCents, durationMin: service.durationMin, next }] as const;
      }),
    ),
  );
  const languages = [...new Set(profiles.flatMap((item) => item.languages.split(",").map((part) => part.trim()).filter(Boolean)))];
  const neighborhoods = [...new Set(profiles.flatMap((item) => item.neighborhoods.split(",").map((part) => part.trim()).filter(Boolean)))];

  return (
    <div className="gt-container py-12">
      <h1 className="gt-h1">{isPt ? "Especialistas" : "Specialists"}</h1>
      <p className="mt-2 max-w-[68ch] text-[var(--muted)]">
        {isPt
          ? "Somente especialistas aprovados, com documento e vídeo verificados, aparecem aqui."
          : "Only approved specialists with verified identity and video appear here."}
      </p>
      <form className="mt-6 grid gap-3 md:grid-cols-4" action="/specialists">
        <div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="specialist-search">
            {isPt ? "Buscar" : "Search"}
          </label>
          <input id="specialist-search" name="q" defaultValue={q} className="gt-input" />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="specialist-language">
            {isPt ? "Idioma" : "Language"}
          </label>
          <select id="specialist-language" name="language" defaultValue={language ?? ""} className="gt-select">
            <option value="">{isPt ? "Todos" : "All"}</option>
            {languages.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="specialist-neighborhood">
            {isPt ? "Bairro" : "Neighborhood"}
          </label>
          <select id="specialist-neighborhood" name="neighborhood" defaultValue={neighborhood ?? ""} className="gt-select">
            <option value="">{isPt ? "Todos" : "All"}</option>
            {neighborhoods.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <button className="gt-btn gt-btn-primary" type="submit">
            {isPt ? "Filtrar" : "Filter"}
          </button>
        </div>
      </form>
      <div className="mt-8">
        {bookable.map((item) => {
          const rating = ratings.get(item.id);
          const offer = offers.get(item.id);
          return (
            <Link key={item.id} href={`/specialists/${item.id}`} className="gt-scan-row no-underline">
              <div className="flex items-center gap-3">
                <PersonAvatar name={item.user.name} photoUrl={item.photoUrl} />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="gt-h3">{item.user.name}</h2>
                    {item.user.isDemo && (
                      <span className="gt-demo-tag">{isPt ? "Perfil de demonstração" : "Demo profile"}</span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--muted)]">
                    {item.languages}
                    {item.neighborhoods ? ` · ${item.neighborhoods}` : ""}
                  </p>
                  <p className="mt-1 text-sm">{ratingLabel(rating?.ratingCount ?? 0, rating?.ratingAvg ?? 0, locale)}</p>
                  {offer && (
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {offer.next
                        ? `${isPt ? "Próximo horário" : "Next open time"}: ${formatShortDateTime(offer.next, locale)}`
                        : isPt
                          ? "Sem horário nos próximos 14 dias"
                          : "No open time in the next 14 days"}
                    </p>
                  )}
                </div>
              </div>
              <div className="sm:text-right">
                {offer && (
                  <p>
                    <span className="text-sm text-[var(--muted)]">{isPt ? "A partir de " : "From "}</span>
                    <strong className="text-xl">{formatBRL(offer.priceCents, locale)}</strong>
                    <span className="text-sm text-[var(--muted)]"> · {offer.durationMin} min</span>
                  </p>
                )}
                <p className="mt-1 text-sm font-semibold text-[var(--brand)]">{isPt ? "Ver perfil" : "View profile"}</p>
              </div>
            </Link>
          );
        })}
      </div>
      {bookable.length === 0 && (
        <div className="mt-8">
          <EmptyState
            title={isPt ? "Nenhum especialista reservável agora." : "No bookable specialist right now."}
            actionHref="/playbooks"
            actionLabel={isPt ? "Ler guias" : "Read guides"}
          />
        </div>
      )}
    </div>
  );
}
