import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { t, pickLocale, categoryDisplayName } from "@/lib/i18n";
import { Card, Badge } from "@/components/ui";

export default async function PlaybooksPage({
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

  const playbooks = await prisma.playbook.findMany({
    where: {
      published: true,
      ...(category
        ? { category: { slug: category, isActive: true } }
        : {}),
    },
    include: {
      category: { select: { slug: true, name: true, nameEn: true } },
    },
    orderBy: locale === "pt" ? { title: "asc" } : { titleEn: "asc" },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-bold">{strings.playbooks.title}</h1>
      <p className="mt-2 text-slate-600">{strings.playbooks.subtitle}</p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          href="/playbooks"
          className={`rounded-full px-4 py-1.5 text-sm font-medium ${
            !category
              ? "bg-emerald-600 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          {strings.playbooks.all}
        </Link>
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/playbooks?category=${cat.slug}`}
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

      {playbooks.length === 0 ? (
        <p className="mt-8 text-center text-slate-500">
          {strings.playbooks.emptyFilter}
        </p>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {playbooks.map((playbook) => (
            <Link key={playbook.id} href={`/playbooks/${playbook.slug}`}>
              <Card className="h-full transition hover:border-emerald-300 hover:shadow-md">
                <Badge variant="success">
                  {categoryDisplayName(locale, playbook.category)}
                </Badge>
                <h2 className="mt-3 text-lg font-semibold">
                  {pickLocale(locale, playbook.title, playbook.titleEn)}
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  {pickLocale(locale, playbook.summary, playbook.summaryEn)}
                </p>
                <p className="mt-4 text-xs text-slate-500">
                  ~{playbook.estMinutes} {strings.playbooks.minRead}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
