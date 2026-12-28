import Link from "next/link";
import { PackageCards } from "@/components/PackageCards";
import { Reveal } from "@/components/Reveal";
import { pickLocale, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { listPackageViews, type PackageView } from "@/lib/packages";
import { getActiveCancellationPolicy } from "@/lib/policy";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Pacotes" : "Packages" };
}

type Policy = Awaited<ReturnType<typeof getActiveCancellationPolicy>>;

function shortPolicy(policy: Policy, isPt: boolean) {
  const { isPublished, fullRefundHours: hours, partialRefundPct: pct } = policy;
  if (!isPublished || hours === null || pct === null) {
    return isPt ? policy.titlePt : policy.titleEn;
  }
  return isPt
    ? `100% de volta até ${hours} h antes; depois, ${pct}%`
    : `100% back until ${hours} h before; ${pct}% after that`;
}

function compareRows(isPt: boolean, policy: Policy) {
  const rows: { label: string; value: (pkg: PackageView) => string }[] = [
    { label: isPt ? "Total" : "Total", value: (pkg) => pkg.price },
    { label: isPt ? "Encontros" : "Meetings", value: (pkg) => String(pkg.meetings) },
    { label: isPt ? "Tempo com o especialista" : "Time with the specialist", value: (pkg) => pkg.totalTime },
    { label: isPt ? "Incluído" : "Included", value: (pkg) => pkg.includes.join(", ") },
    { label: isPt ? "Não incluído" : "Not included", value: (pkg) => pkg.excludes.join(", ") },
    {
      label: isPt ? "Taxas de terceiros" : "Third-party fees",
      value: () => (isPt ? "Pagas por você, direto a quem cobra" : "Paid by you, directly to whoever charges"),
    },
    { label: isPt ? "Cancelamento" : "Cancellation", value: () => shortPolicy(policy, isPt) },
  ];
  return rows;
}

export default async function PackagesPage() {
  const locale: Locale = await getLocale();
  const isPt = locale === "pt";
  const [packages, policy] = await Promise.all([
    listPackageViews(locale),
    getActiveCancellationPolicy(),
  ]);

  return (
    <>
      <section className="gt-container pb-20 pt-12">
        <h1 className="gt-display max-w-[15ch]">
          {isPt ? "A chegada inteira, por um preço só." : "The whole arrival, for one price."}
        </h1>
        <p className="gt-lead mt-6 max-w-[56ch]">
          {isPt
            ? "Um especialista acompanha todos os encontros do pacote. O total abaixo é o que você paga."
            : "One specialist goes with you to every meeting in the package. The total below is what you pay."}
        </p>
        <div className="mt-14">
          <PackageCards packages={packages} locale={locale} withScenes />
        </div>
      </section>

      {packages.length > 1 && (
        <section id="compare" className="gt-section is-white">
          <div className="gt-container">
            <h2 className="gt-title">{isPt ? "Lado a lado" : "Side by side"}</h2>
            <Reveal className="mt-10">
              <table role="table" className="gt-compare">
                <caption className="sr-only">
                  {isPt ? "Comparação dos pacotes" : "Package comparison"}
                </caption>
                <thead role="rowgroup">
                  <tr role="row">
                    <td role="cell" />
                    {packages.map((pkg) => (
                      <th key={pkg.slug} role="columnheader" scope="col">
                        <Link href={`/packages/${pkg.slug}`} className="gt-link">
                          {pkg.title}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {compareRows(isPt, policy).map((row) => (
                    <tr key={row.label} role="row">
                      <th role="rowheader" scope="row">
                        {row.label}
                      </th>
                      {packages.map((pkg) => (
                        <td key={pkg.slug} role="cell" data-package={pkg.title}>
                          <span>{row.value(pkg)}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Reveal>
          </div>
        </section>
      )}

      <section className="gt-section">
        <div className="gt-container grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <h2 className="gt-title">{pickLocale(locale, policy.titlePt, policy.titleEn)}</h2>
          <div>
            <p className="max-w-[66ch]">{pickLocale(locale, policy.bodyPt, policy.bodyEn)}</p>
            <p className="mt-8 font-semibold">
              {isPt ? "Só precisa de uma parte?" : "Only need one part?"}
            </p>
            <Link href="/services" className="gt-link">
              {isPt ? "Ver serviços avulsos" : "See single services"}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
