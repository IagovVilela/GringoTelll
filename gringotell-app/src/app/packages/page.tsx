import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { formatBRL } from "@/lib/config";
import { t, pickLocale } from "@/lib/i18n";
import { Card } from "@/components/ui";

export default async function PackagesPage() {
  const locale = await getLocale();
  const strings = t(locale);
  const packages = await prisma.package.findMany({
    where: { isActive: true },
    include: { steps: { orderBy: { sortOrder: "asc" } } },
    orderBy: { sortOrder: "asc" },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-bold">{strings.packages.title}</h1>
      <p className="mt-2 max-w-2xl text-slate-600">{strings.packages.subtitle}</p>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {packages.map((pkg) => (
          <Card key={pkg.id} className="flex flex-col">
            <h2 className="text-xl font-semibold">{pickLocale(locale, pkg.title, pkg.titleEn)}</h2>
            <p className="mt-2 flex-1 text-sm text-slate-600">
              {pickLocale(locale, pkg.description, pkg.descriptionEn)}
            </p>
            <p className="mt-4 text-sm text-slate-500">
              {pickLocale(locale, pkg.durationLabelPt, pkg.durationLabelEn)}
            </p>
            <p className="mt-4 text-2xl font-bold text-emerald-700">{formatBRL(pkg.priceCents)}</p>
            <Link
              href={`/packages/${pkg.slug}`}
              className="mt-4 block rounded-lg bg-emerald-600 py-2.5 text-center font-medium text-white hover:bg-emerald-700"
            >
              {strings.packages.bookNow}
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
