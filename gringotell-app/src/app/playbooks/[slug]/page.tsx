import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { t, pickLocale, categoryDisplayName } from "@/lib/i18n";
import { parseStepsArray } from "@/lib/slug";
import { Badge } from "@/components/ui";
import { PlaybookViewTracker } from "@/components/PlaybookViewTracker";

export default async function PlaybookDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getLocale();
  const strings = t(locale);

  const playbook = await prisma.playbook.findUnique({
    where: { slug },
    include: {
      category: { select: { slug: true, name: true, nameEn: true } },
      relatedService: { select: { id: true, title: true, titleEn: true } },
      relatedPackage: { select: { slug: true, title: true, titleEn: true } },
    },
  });

  if (!playbook) notFound();

  const title = pickLocale(locale, playbook.title, playbook.titleEn);
  const summary = pickLocale(locale, playbook.summary, playbook.summaryEn);
  const content = pickLocale(locale, playbook.content, playbook.contentEn);
  const steps = parseStepsArray(
    locale === "pt" ? playbook.steps : playbook.stepsEn,
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <PlaybookViewTracker slug={playbook.slug} />
      <Link href="/playbooks" className="text-sm text-emerald-600 hover:underline">
        ← {strings.playbooks.back}
      </Link>

      <Badge variant="success">
        {categoryDisplayName(locale, playbook.category)}
      </Badge>
      <h1 className="mt-3 text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-slate-600">{summary}</p>
      {playbook.lastReviewedAt && (
        <p className="mt-2 text-xs text-slate-500">
          {locale === "pt" ? "Última revisão" : "Last reviewed"}:{" "}
          {playbook.lastReviewedAt.toLocaleDateString(locale === "pt" ? "pt-BR" : "en-US")}
        </p>
      )}

      <div className="prose prose-slate mt-8 max-w-none">
        {content.split("\n").map((line, i) => {
          if (line.startsWith("# ")) {
            return (
              <h2 key={i} className="text-xl font-bold mt-6 mb-2">
                {line.slice(2)}
              </h2>
            );
          }
          if (line.startsWith("## ")) {
            return (
              <h3 key={i} className="text-lg font-semibold mt-4 mb-2">
                {line.slice(3)}
              </h3>
            );
          }
          if (line.startsWith("- ")) {
            return (
              <li key={i} className="ml-4 text-slate-700">
                {line.slice(2)}
              </li>
            );
          }
          if (line.trim()) {
            return (
              <p key={i} className="text-slate-700 my-2">
                {line}
              </p>
            );
          }
          return null;
        })}
      </div>

      <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
        <h2 className="font-semibold text-emerald-900">{strings.playbooks.checklist}</h2>
        <ol className="mt-4 space-y-2">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-3 text-sm text-emerald-800">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <p className="font-medium">{strings.playbooks.needHelp}</p>
        <p className="mt-1 text-sm text-slate-600">{strings.playbooks.needHelpDesc}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {playbook.relatedService && (
            <Link
              href={`/services/${playbook.relatedService.id}`}
              className="inline-block rounded-lg bg-emerald-600 px-6 py-2.5 font-medium text-white hover:bg-emerald-700"
            >
              {pickLocale(locale, playbook.relatedService.title, playbook.relatedService.titleEn)}
            </Link>
          )}
          {!playbook.relatedService && !playbook.relatedPackage && (
            <Link
              href={`/services?category=${playbook.category.slug}`}
              className="inline-block rounded-lg bg-emerald-600 px-6 py-2.5 font-medium text-white hover:bg-emerald-700"
            >
              {strings.playbooks.hireSpecialist}
            </Link>
          )}
          {playbook.relatedPackage && (
            <Link
              href={`/packages/${playbook.relatedPackage.slug}`}
              className="inline-block rounded-lg border border-emerald-600 px-6 py-2.5 font-medium text-emerald-700"
            >
              {pickLocale(locale, playbook.relatedPackage.title, playbook.relatedPackage.titleEn)}
            </Link>
          )}
        </div>
        {playbook.officialLinks && playbook.officialLinks !== "[]" && (
          <ul className="mt-4 text-sm text-slate-600">
            {(JSON.parse(playbook.officialLinks) as { label: string; url: string }[]).map((link) => (
              <li key={link.url}>
                <a href={link.url} className="text-emerald-700 underline" target="_blank" rel="noreferrer">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
