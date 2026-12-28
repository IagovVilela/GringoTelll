import { isServiceBookable } from "@/lib/catalog";
import { formatBRL } from "@/lib/config";
import { formatDuration, formatShortDateTime, localeTag, ratingLabel } from "@/lib/format";
import { pickLocale, type Locale } from "@/lib/i18n";
import { prisma } from "@/lib/prisma";
import { liveRatingsBySpecialist } from "@/lib/ratings";
import { listAvailableSlots, PILOT_TIMEZONE } from "@/lib/scheduling";
import { bookableSpecialistSelect } from "@/lib/specialist-profile";

const LOOKAHEAD_DAYS = 14;
const DAY_MS = 24 * 60 * 60_000;

/** The order a newcomer usually needs help in. Matched against the English service title. */
const JOURNEY = [
  { key: "cpf", match: "get a CPF", en: "CPF", pt: "CPF", daysEn: "Day 0–3", daysPt: "Dia 0–3" },
  { key: "bank", match: "bank account", en: "Bank", pt: "Banco", daysEn: "Day 0–3", daysPt: "Dia 0–3" },
  { key: "health", match: "Clinic accompaniment", en: "Health", pt: "Saúde", daysEn: "Day 4–14", daysPt: "Dia 4–14" },
  { key: "housing", match: "Rental", en: "Housing", pt: "Moradia", daysEn: "Day 15–30", daysPt: "Dia 15–30" },
] as const;

const BENTO_EXTRAS = ["SIM or eSIM", "Federal Police"];
const GUIDE_SLUGS = ["get-cpf-brazil", "open-bank-account", "book-doctor-rio", "alugar-apartamento-rio"];

export type JourneyKey = (typeof JOURNEY)[number]["key"];

export type ServiceView = {
  id: string;
  title: string;
  description: string;
  limit: string | null;
  price: string;
  duration: string;
  specialistName: string;
  specialistPhoto: string | null;
  isDemo: boolean;
  nextTimes: string[];
};

export type JourneyStop = {
  key: JourneyKey;
  label: string;
  days: string;
  service: ServiceView;
};

export type DemoWeek = {
  days: { weekday: string; day: string; open: boolean; picked: boolean }[];
  times: string[];
  pickedLabel: string;
};

function buildDemoWeek(slots: Date[], locale: Locale): DemoWeek | null {
  const first = slots[0];
  if (!first) return null;
  const tag = localeTag(locale);
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: PILOT_TIMEZONE });
  const weekday = new Intl.DateTimeFormat(tag, { timeZone: PILOT_TIMEZONE, weekday: "short" });
  const dayNumber = new Intl.DateTimeFormat(tag, { timeZone: PILOT_TIMEZONE, day: "numeric" });
  const time = new Intl.DateTimeFormat(tag, {
    timeZone: PILOT_TIMEZONE,
    hour: locale === "pt" ? "2-digit" : "numeric",
    minute: "2-digit",
  });
  const openDays = new Set(slots.map((slot) => dayKey.format(slot)));
  const pickedDay = dayKey.format(first);

  return {
    days: Array.from({ length: 7 }, (_, index) => {
      const date = new Date(first.getTime() + index * DAY_MS);
      const key = dayKey.format(date);
      return {
        weekday: weekday.format(date).replace(".", ""),
        day: dayNumber.format(date),
        open: openDays.has(key),
        picked: key === pickedDay,
      };
    }),
    times: slots
      .filter((slot) => dayKey.format(slot) === pickedDay)
      .slice(0, 4)
      .map((slot) => time.format(slot)),
    pickedLabel: formatShortDateTime(first, locale),
  };
}

export async function getHomeData(locale: Locale) {
  const now = new Date();
  const services = (
    await prisma.service.findMany({
      where: { isActive: true, isFeatured: true, catalogStatus: "ACTIVE" },
      include: {
        specialist: {
          select: { ...bookableSpecialistSelect, user: { select: { name: true, isDemo: true } } },
        },
      },
      orderBy: { priceCents: "asc" },
    })
  ).filter(isServiceBookable);

  const picks = [...JOURNEY.map((stop) => stop.match), ...BENTO_EXTRAS].flatMap(
    (match) => services.find((service) => service.titleEn.includes(match)) ?? [],
  );
  const cheapest = services[0];
  const shown = [...new Set(cheapest ? [...picks, cheapest] : picks)];

  const slotsByService = new Map(
    await Promise.all(
      shown.map(
        async (service) =>
          [
            service.id,
            await listAvailableSlots({
              specialistId: service.specialistId,
              durationMin: service.durationMin,
              from: now,
              days: LOOKAHEAD_DAYS,
            }),
          ] as const,
      ),
    ),
  );

  function toView(service: (typeof services)[number]): ServiceView {
    return {
      id: service.id,
      title: pickLocale(locale, service.title, service.titleEn),
      description: pickLocale(locale, service.description, service.descriptionEn),
      limit: pickLocale(locale, service.regulatoryLimitPt ?? "", service.regulatoryLimitEn ?? "") || null,
      price: formatBRL(service.priceCents, locale),
      duration: formatDuration(service.durationMin),
      specialistName: service.specialist.user.name,
      specialistPhoto: service.specialist.photoUrl,
      isDemo: service.specialist.user.isDemo,
      nextTimes: (slotsByService.get(service.id) ?? [])
        .slice(0, 3)
        .map((slot) => formatShortDateTime(slot, locale)),
    };
  }

  const journey: JourneyStop[] = JOURNEY.flatMap((stop) => {
    const service = services.find((item) => item.titleEn.includes(stop.match));
    if (!service) return [];
    return {
      key: stop.key,
      label: locale === "pt" ? stop.pt : stop.en,
      days: locale === "pt" ? stop.daysPt : stop.daysEn,
      service: toView(service),
    };
  });

  const specialistIds = [...new Set(services.map((service) => service.specialistId))];
  const [ratings, guides] = await Promise.all([
    liveRatingsBySpecialist(specialistIds),
    prisma.playbook.findMany({
      where: { published: true, slug: { in: GUIDE_SLUGS } },
      select: { slug: true, title: true, titleEn: true, summary: true, summaryEn: true },
    }),
  ]);

  return {
    serviceCount: services.length,
    cheapest: cheapest ? toView(cheapest) : null,
    journey,
    bento: picks.map(toView),
    demoWeek: journey[0]
      ? buildDemoWeek(slotsByService.get(journey[0].service.id) ?? [], locale)
      : null,
    specialists: specialistIds.map((id) => {
      const offered = services.filter((service) => service.specialistId === id);
      const { specialist } = offered[0]!;
      const rating = ratings.get(id);
      return {
        id,
        name: specialist.user.name,
        isDemo: specialist.user.isDemo,
        photoUrl: specialist.photoUrl,
        languages: specialist.languages,
        neighborhoods: specialist.neighborhoods,
        rating: ratingLabel(rating?.ratingCount ?? 0, rating?.ratingAvg ?? 0, locale),
        services: offered.map((service) => pickLocale(locale, service.title, service.titleEn)),
        fromPrice: formatBRL(offered[0]!.priceCents, locale),
      };
    }),
    guides: GUIDE_SLUGS.flatMap((slug) => guides.find((guide) => guide.slug === slug) ?? []).map(
      (guide) => ({
        slug: guide.slug,
        title: pickLocale(locale, guide.title, guide.titleEn),
        summary: pickLocale(locale, guide.summary, guide.summaryEn),
      }),
    ),
  };
}
