import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { t, pickLocale, categoryDisplayName } from "@/lib/i18n";
import { EmptyState } from "@/components/ui";
import { parseStepsArray } from "@/lib/slug";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Guias" : "Guides" };
}

export default async function PlaybooksPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const locale = await getLocale();
  const strings = t(locale);
  const isPt = locale === "pt";
  const { category, q } = await searchParams;

  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  const playbooks = await prisma.playbook.findMany({
    where: {
      published: true,
      ...(category ? { category: { slug: category, isActive: true } } : {}),
    },
    include: {
      category: { select: { slug: true, name: true, nameEn: true } },
    },
    orderBy: locale === "pt" ? { title: "asc" } : { titleEn: "asc" },
  });
  const query = q?.trim().toLowerCase() ?? "";
  const visible = playbooks.filter((playbook) => {
    if (!query) return true;
    return `${playbook.title} ${playbook.titleEn} ${playbook.summary} ${playbook.summaryEn}`
      .toLowerCase()
      .includes(query);
  });

  return (
    <div className="gt-container py-12">
      <h1 className="gt-h1">{strings.playbooks.title}</h1>
      <p className="mt-2 text-[var(--muted)]">{strings.playbooks.subtitle}</p>
      <form className="mt-6" action="/playbooks">
        {category && <input type="hidden" name="category" value={category} />}
        <label className="mb-1 block text-sm font-semibold" htmlFor="guide-search">
          {isPt ? "Buscar guias" : "Search guides"}
        </label>
        <input id="guide-search" name="q" defaultValue={q} className="gt-input max-w-md" />
      </form>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link href="/playbooks" className={`gt-chip ${!category ? "is-active" : ""}`}>
          {strings.playbooks.all}
        </Link>
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/playbooks?category=${cat.slug}`}
            className={`gt-chip ${category === cat.slug ? "is-active" : ""}`}
          >
            {categoryDisplayName(locale, cat)}
          </Link>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={strings.playbooks.emptyFilter} actionHref="/playbooks" actionLabel={strings.playbooks.all} />
        </div>
      ) : (
        <div className="mt-8">
          {visible.map((playbook) => {
            const steps = parseStepsArray(locale === "pt" ? playbook.steps : playbook.stepsEn);
            return (
              <Link key={playbook.id} href={`/playbooks/${playbook.slug}`} className="gt-read-row no-underline">
                <p className="text-sm font-semibold text-[var(--brand)]">{categoryDisplayName(locale, playbook.category)}</p>
                <h2 className="mt-1 text-lg font-semibold">
                  {pickLocale(locale, playbook.title, playbook.titleEn)}
                </h2>
                <p className="mt-2 max-w-[68ch] text-sm text-[var(--muted)]">
                  {pickLocale(locale, playbook.summary, playbook.summaryEn)}
                </p>
                <p className="mt-3 text-sm text-[var(--muted)]">
                  {isPt ? "Leitura" : "Reading"}: {playbook.estMinutes} min
                  {" · "}
                  {steps.length} {isPt ? "passos" : "steps"}
                  {playbook.lastReviewedAt
                    ? ` · ${isPt ? "Atualizado" : "Updated"} ${playbook.lastReviewedAt.toLocaleDateString(isPt ? "pt-BR" : "en-US")}`
                    : ""}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
