import { formatBRL } from "@/lib/config";
import { formatDuration } from "@/lib/format";
import { pickLocale, type Locale } from "@/lib/i18n";
import { prisma } from "@/lib/prisma";

export type PackageView = {
  slug: string;
  title: string;
  description: string;
  price: string;
  meetings: number;
  totalTime: string;
  includes: string[];
  excludes: string[];
  /** Has more meetings than every other package. A fact from the catalog, not a popularity claim. */
  isMostComplete: boolean;
};

export function splitList(text: string, separator: "," | ";"): string[] {
  return text
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => item[0]!.toUpperCase() + item.slice(1));
}

export async function listPackageViews(locale: Locale): Promise<PackageView[]> {
  const packages = await prisma.package.findMany({
    where: { isActive: true },
    include: { steps: { select: { durationMin: true } } },
    orderBy: { sortOrder: "asc" },
  });
  const most = Math.max(...packages.map((pkg) => pkg.steps.length));
  const hasSingleMost = packages.filter((pkg) => pkg.steps.length === most).length === 1;

  return packages.map((pkg) => ({
    slug: pkg.slug,
    title: pickLocale(locale, pkg.title, pkg.titleEn),
    description: pickLocale(locale, pkg.description, pkg.descriptionEn),
    price: formatBRL(pkg.priceCents, locale),
    meetings: pkg.steps.length,
    totalTime: formatDuration(pkg.steps.reduce((sum, step) => sum + step.durationMin, 0)),
    includes: splitList(pickLocale(locale, pkg.includesPt, pkg.includesEn), ";"),
    excludes: splitList(pickLocale(locale, pkg.excludesPt, pkg.excludesEn), ","),
    isMostComplete: packages.length > 1 && hasSingleMost && pkg.steps.length === most,
  }));
}

/** Places the most complete package in the middle of a three-card row. */
export function withMostCompleteInMiddle(packages: PackageView[]): PackageView[] {
  const featured = packages.find((pkg) => pkg.isMostComplete);
  if (!featured) return packages;
  const rest = packages.filter((pkg) => pkg !== featured);
  const middle = Math.floor(packages.length / 2);
  return [...rest.slice(0, middle), featured, ...rest.slice(middle)];
}
