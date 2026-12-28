import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { pickLocale, type Locale } from "@/lib/i18n";
import { packageScene, packageSceneName } from "@/lib/media";
import { withMostCompleteInMiddle, type PackageView } from "@/lib/packages";
import { CheckItem } from "./CheckItem";

export function PackageCards({
  packages,
  locale,
  withScenes = false,
}: {
  packages: PackageView[];
  locale: Locale;
  withScenes?: boolean;
}) {
  const isPt = locale === "pt";

  return (
    <div className="gt-packages">
      {withMostCompleteInMiddle(packages).map((pkg) => {
        const scene = withScenes ? packageScene(pkg.slug) : null;
        return (
          <article key={pkg.slug} className={`gt-package ${pkg.isMostComplete ? "is-night" : ""}`}>
            {scene && (
              <ViewTransition name={packageSceneName(pkg.slug)} share="gt-morph" default="none">
                <div className="gt-scene gt-package-scene">
                  <Image
                    src={scene.poster}
                    alt={pickLocale(locale, scene.altPt, scene.altEn)}
                    fill
                    loading="eager"
                    sizes="(min-width: 1000px) 400px, 100vw"
                    style={{ objectPosition: scene.position }}
                  />
                </div>
              </ViewTransition>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-2xl font-bold tracking-tight">{pkg.title}</h3>
              {pkg.isMostComplete && (
                <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-[var(--ink)]">
                  {isPt ? "Mais completo" : "Most complete"}
                </span>
              )}
            </div>
            <p className="gt-soft mt-3">{pkg.description}</p>
            <p className="gt-price mt-7">{pkg.price}</p>
            <p className="gt-soft mt-2">
              {pkg.meetings} {isPt ? "encontros" : "meetings"}, {pkg.totalTime}{" "}
              {isPt ? "de acompanhamento" : "together"}
            </p>
            <ul className="mb-8 mt-6 space-y-2.5">
              {pkg.includes.map((item) => (
                <CheckItem key={item}>{item}</CheckItem>
              ))}
            </ul>
            <Link
              href={`/packages/${pkg.slug}`}
              className={`gt-btn mt-auto w-full ${pkg.isMostComplete ? "gt-btn-light" : "gt-btn-primary"}`}
            >
              {isPt ? "Ver" : "See"} {pkg.title}
            </Link>
          </article>
        );
      })}
    </div>
  );
}
