import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { t, pickLocale, categoryDisplayName } from "@/lib/i18n";
import { parseStepsArray } from "@/lib/slug";
import { PlaybookViewTracker } from "@/components/PlaybookViewTracker";
import { PlaybookChecklist } from "@/components/PlaybookChecklist";
import { Breadcrumb } from "@/components/Breadcrumb";
import { ReadingProgress } from "@/components/ReadingProgress";
import { formatBRL } from "@/lib/config";
import { playbookScene } from "@/lib/media";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await getLocale();
  const playbook = await prisma.playbook.findUnique({ where: { slug } });
  if (!playbook) return { title: locale === "pt" ? "Guia" : "Guide" };
  return { title: locale === "pt" ? playbook.title : playbook.titleEn };
}

export default async function PlaybookDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getLocale();
  const strings = t(locale);
  const isPt = locale === "pt";

  const playbook = await prisma.playbook.findUnique({
    where: { slug },
    include: {
      category: { select: { slug: true, name: true, nameEn: true } },
      relatedService: { select: { id: true, title: true, titleEn: true, priceCents: true, durationMin: true } },
      relatedPackage: { select: { slug: true, title: true, titleEn: true, priceCents: true } },
    },
  });

  if (!playbook) notFound();

  const title = pickLocale(locale, playbook.title, playbook.titleEn);
  const summary = pickLocale(locale, playbook.summary, playbook.summaryEn);
  const content = pickLocale(locale, playbook.content, playbook.contentEn);
  const steps = parseStepsArray(locale === "pt" ? playbook.steps : playbook.stepsEn);
  const headings = content
    .split("\n")
    .filter((line) => line.startsWith("# ") || line.startsWith("## "))
    .map((line) => line.replace(/^#+ /, ""));
  const cover = playbookScene(playbook.slug);

  return (
    <div className="gt-container grid gap-8 py-12 lg:grid-cols-[220px_1fr]">
      <aside className="hidden lg:block">
        <p className="text-sm font-semibold">{isPt ? "Neste guia" : "In this guide"}</p>
        <ul className="mt-3 space-y-2 text-sm">
          {headings.map((heading) => (
            <li key={heading}>
              <a href={`#${heading.toLowerCase().replace(/\s+/g, "-")}`}>{heading}</a>
            </li>
          ))}
        </ul>
      </aside>
      <article className="min-w-0">
        <PlaybookViewTracker slug={playbook.slug} />
        <Breadcrumb items={[{ href: "/playbooks", label: strings.playbooks.title }, { label: title }]} />
        <h1 className="gt-h1 mt-4">{title}</h1>
        <p className="mt-2 text-sm font-semibold text-[var(--brand)]">{categoryDisplayName(locale, playbook.category)}</p>
        <p className="mt-2 text-[var(--muted)]">{summary}</p>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {isPt ? "Tempo de leitura" : "Reading time"}: {playbook.estMinutes} min
          {" · "}
          {steps.length} {isPt ? "passos" : "steps"}
        </p>
        {playbook.lastReviewedAt && (
          <p className="mt-2 text-sm text-[var(--muted)]">
            {isPt ? "Última revisão" : "Last reviewed"}:{" "}
            {playbook.lastReviewedAt.toLocaleDateString(isPt ? "pt-BR" : "en-US")}
          </p>
        )}

        {cover && (
          <div className="gt-scene mt-8 aspect-video w-full sm:aspect-[21/9] rounded-[var(--radius-lg)]">
            <Image
              src={cover.poster}
              alt={pickLocale(locale, cover.altPt, cover.altEn)}
              fill
              loading="eager"
              sizes="(min-width: 1024px) 900px, 100vw"
              style={{ objectPosition: cover.position }}
            />
          </div>
        )}

        <div className="mt-8">
          <ReadingProgress targetId="guide-content" />
        </div>
        <div id="guide-content" className="mt-6 max-w-[72ch]">
          {content.split("\n").map((line, i) => {
            if (line.startsWith("# ")) {
              const heading = line.slice(2);
              return (
                <h2 key={i} id={heading.toLowerCase().replace(/\s+/g, "-")} className="gt-h2 mt-6 mb-2">
                  {heading}
                </h2>
              );
            }
            if (line.startsWith("## ")) {
              const heading = line.slice(3);
              return (
                <h3 key={i} id={heading.toLowerCase().replace(/\s+/g, "-")} className="gt-h3 mt-4 mb-2">
                  {heading}
                </h3>
              );
            }
            if (line.startsWith("- ")) {
              return (
                <li key={i} className="ml-4">
                  {line.slice(2)}
                </li>
              );
            }
            if (line.trim()) {
              return (
                <p key={i} className="my-2">
                  {line}
                </p>
              );
            }
            return null;
          })}
        </div>

        <PlaybookChecklist slug={playbook.slug} steps={steps} locale={locale} />

        <div className="gt-card mt-8">
          <p className="font-medium">{strings.playbooks.needHelp}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">{strings.playbooks.needHelpDesc}</p>
          <p className="mt-3 text-sm">
            {isPt
              ? "Se travar, leia o passo de novo, confira os documentos e fale com o suporte."
              : "If you get stuck, reread the step, check the documents, and contact support."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {playbook.relatedService && (
              <Link href={`/services/${playbook.relatedService.id}`} className="gt-btn gt-btn-primary">
                {pickLocale(locale, playbook.relatedService.title, playbook.relatedService.titleEn)} ·{" "}
                {formatBRL(playbook.relatedService.priceCents, locale)} · {playbook.relatedService.durationMin} min
              </Link>
            )}
            {!playbook.relatedService && !playbook.relatedPackage && (
              <Link href={`/services?category=${playbook.category.slug}`} className="gt-btn gt-btn-primary">
                {strings.playbooks.hireSpecialist}
              </Link>
            )}
            {playbook.relatedPackage && (
              <Link href={`/packages/${playbook.relatedPackage.slug}`} className="gt-btn gt-btn-secondary">
                {pickLocale(locale, playbook.relatedPackage.title, playbook.relatedPackage.titleEn)} ·{" "}
                {formatBRL(playbook.relatedPackage.priceCents, locale)}
              </Link>
            )}
          </div>
          {playbook.officialLinks && playbook.officialLinks !== "[]" && (
            <ul className="mt-4 text-sm">
              {(JSON.parse(playbook.officialLinks) as { label: string; url: string }[]).map((link) => (
                <li key={link.url}>
                  <a href={link.url} className="text-[var(--brand)] underline" target="_blank" rel="noreferrer">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </article>
    </div>
  );
}
