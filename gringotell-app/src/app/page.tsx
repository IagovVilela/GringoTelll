import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { APP_CONFIG } from "@/lib/config";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";
import { Card, Badge } from "@/components/ui";

export default async function HomePage() {
  const locale = await getLocale();
  const strings = t(locale);

  const [serviceCount, playbookCount, specialistCount] = await Promise.all([
    prisma.service.count({ where: { isActive: true } }),
    prisma.playbook.count({ where: { published: true } }),
    prisma.specialistProfile.count({ where: { verificationStatus: "APPROVED" } }),
  ]);

  const tagline = locale === "pt" ? APP_CONFIG.taglinePt : APP_CONFIG.tagline;

  return (
    <div>
      <section className="bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <Badge variant="success">
            <span className="bg-transparent text-emerald-100">
              {strings.home.pilot}: {APP_CONFIG.pilotCity}
            </span>
          </Badge>
          <h1 className="mt-4 max-w-2xl text-4xl font-bold tracking-tight md:text-5xl">
            {tagline}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-emerald-50">
            {strings.home.heroDesc}
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/services"
              className="rounded-lg bg-white px-6 py-3 font-medium text-emerald-700 hover:bg-emerald-50"
            >
              {strings.home.ctaServices}
            </Link>
            <Link
              href="/playbooks"
              className="rounded-lg border border-white/40 px-6 py-3 font-medium text-white hover:bg-white/10"
            >
              {strings.home.ctaGuides}
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <p className="text-3xl font-bold text-emerald-600">{playbookCount}</p>
            <p className="mt-1 font-medium">{strings.home.statPlaybooks}</p>
            <p className="mt-2 text-sm text-slate-600">
              {strings.home.statPlaybooksDesc}
            </p>
          </Card>
          <Card>
            <p className="text-3xl font-bold text-emerald-600">{serviceCount}</p>
            <p className="mt-1 font-medium">{strings.home.statServices}</p>
            <p className="mt-2 text-sm text-slate-600">
              {strings.home.statServicesDesc}
            </p>
          </Card>
          <Card>
            <p className="text-3xl font-bold text-emerald-600">{specialistCount}</p>
            <p className="mt-1 font-medium">{strings.home.statSpecialists}</p>
            <p className="mt-2 text-sm text-slate-600">
              {strings.home.statSpecialistsDesc}
            </p>
          </Card>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-2xl font-bold text-slate-900">
            {strings.home.howItWorks}
          </h2>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {[
              { step: "1", title: strings.home.know, desc: strings.home.knowDesc },
              { step: "2", title: strings.home.do, desc: strings.home.doDesc },
              { step: "3", title: strings.home.trust, desc: strings.home.trustDesc },
            ].map((item) => (
              <div key={item.step} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-700">
                  {item.step}
                </span>
                <div>
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold">{strings.home.first30}</h2>
        <p className="mt-2 text-slate-600">{strings.home.first30Desc}</p>
        <Card className="mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-lg font-semibold">{strings.home.newcomerTitle}</p>
            <p className="text-sm text-slate-600">{strings.home.newcomerDesc}</p>
          </div>
          <Link
            href="/packages"
            className="mt-4 inline-block rounded-lg bg-emerald-600 px-6 py-3 text-center font-medium text-white hover:bg-emerald-700"
          >
            {strings.home.viewPackages}
          </Link>
        </Card>
      </section>
    </div>
  );
}
