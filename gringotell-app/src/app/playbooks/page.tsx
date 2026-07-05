import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { t, pickLocale, categoryLabel } from "@/lib/i18n";
import { Card, Badge } from "@/components/ui";

export default async function PlaybooksPage() {
  const locale = await getLocale();
  const strings = t(locale);

  const playbooks = await prisma.playbook.findMany({
    where: { published: true },
    orderBy: locale === "pt" ? { title: "asc" } : { titleEn: "asc" },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-bold">{strings.playbooks.title}</h1>
      <p className="mt-2 text-slate-600">{strings.playbooks.subtitle}</p>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {playbooks.map((playbook) => (
          <Link key={playbook.id} href={`/playbooks/${playbook.slug}`}>
            <Card className="h-full transition hover:border-emerald-300 hover:shadow-md">
              <Badge variant="success">
                {categoryLabel(locale, playbook.category)}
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
    </div>
  );
}
