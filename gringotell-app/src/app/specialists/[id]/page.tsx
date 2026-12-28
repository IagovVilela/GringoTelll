import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { pickLocale } from "@/lib/i18n";
import { Card } from "@/components/ui";
import Link from "next/link";
import { isFullyVerified, isIdentityVerified, isVideoVerified, isSpecialistBookable } from "@/lib/verification";
import { liveSpecialistRating } from "@/lib/ratings";
import { ratingLabel, formatMoney } from "@/lib/format";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Breadcrumb } from "@/components/Breadcrumb";
import { getCurrentUser } from "@/lib/auth";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await prisma.specialistProfile.findUnique({
    where: { id },
    include: { user: { select: { name: true } } },
  });
  return { title: profile?.user.name ?? "Specialist" };
}

export default async function SpecialistPublicPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const locale = await getLocale();
  const isPt = locale === "pt";
  const user = await getCurrentUser();
  const profile = await prisma.specialistProfile.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, isDemo: true, isActive: true } },
      categoryApprovals: { include: { category: true } },
      services: { where: { isActive: true, catalogStatus: "ACTIVE" } },
      availabilityRules: { select: { id: true } },
      reviews: {
        take: 8,
        orderBy: { createdAt: "desc" },
        where: { booking: { isDemo: false, isTest: false, status: "COMPLETED" } },
        include: { reviewer: { select: { name: true } } },
      },
    },
  });
  if (!profile || !profile.user.isActive || profile.verificationStatus !== "APPROVED") notFound();

  const rating = await liveSpecialistRating(profile.id);
  const identityOk = isIdentityVerified(profile);
  const videoOk = isVideoVerified(profile);
  const verified = isFullyVerified(profile);
  const bookable = isSpecialistBookable(profile);
  const firstService = profile.services[0];

  return (
    <div className="gt-container grid gap-8 py-12 lg:grid-cols-[1.2fr_0.8fr]">
      <div>
        <Breadcrumb
          items={[
            { href: "/specialists", label: isPt ? "Especialistas" : "Specialists" },
            { label: profile.user.name },
          ]}
        />
        <div className="mt-4 flex items-center gap-4">
          <PersonAvatar name={profile.user.name} photoUrl={profile.photoUrl} size={72} />
          <div>
            <h1 className="gt-h1">{profile.user.name}</h1>
            <p className="text-sm text-[var(--muted)]">
              {profile.languages} · {profile.neighborhoods}
            </p>
          </div>
        </div>
        <p className="mt-4 max-w-[68ch]">{profile.bio}</p>
        {profile.user.isDemo && (
          <p className="mt-2 text-sm text-[var(--warning)]">{isPt ? "Perfil de demonstração." : "Demo profile."}</p>
        )}
        <Card className="mt-6">
          <h2 className="gt-h3">{isPt ? "Verificação" : "Verification"}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              {identityOk
                ? isPt
                  ? "Documento de identidade verificado"
                  : "Identity document verified"
                : isPt
                  ? "Documento de identidade ainda não verificado"
                  : "Identity document not verified yet"}
            </li>
            <li>
              {videoOk
                ? isPt
                  ? "Vídeo de apresentação verificado"
                  : "Intro video verified"
                : isPt
                  ? "Vídeo de apresentação ainda não verificado"
                  : "Intro video not verified yet"}
            </li>
            {profile.verifiedLanguages && <li>{isPt ? "Idiomas conferidos" : "Languages checked"}</li>}
            {profile.verifiedExperience && <li>{isPt ? "Experiência conferida" : "Experience checked"}</li>}
            {verified && profile.verifiedAt && (
              <li>
                {isPt ? "Data da verificação" : "Verified on"}:{" "}
                {profile.verifiedAt.toLocaleDateString(isPt ? "pt-BR" : "en-US")}
              </li>
            )}
          </ul>
          <p className="mt-3 text-sm">
            {isPt ? "Categorias aprovadas" : "Approved categories"}:{" "}
            {profile.categoryApprovals
              .filter((item) => item.status === "APPROVED")
              .map((item) => pickLocale(locale, item.category.name, item.category.nameEn))
              .join(", ") || "—"}
          </p>
          <p className="mt-2 text-sm">{ratingLabel(rating.ratingCount, rating.ratingAvg, locale)}</p>
        </Card>
        {videoOk && profile.videoIntroUrl ? (
          <video className="mt-6 w-full rounded-lg" src={profile.videoIntroUrl} controls poster={profile.photoUrl ?? undefined}>
            {isPt ? "Seu navegador não reproduz vídeo." : "Your browser cannot play this video."}
          </video>
        ) : null}
        <div className="mt-6">
          <h2 className="gt-h3">{isPt ? "Serviços" : "Services"}</h2>
          {profile.services.map((service) => (
            <Link key={service.id} href={`/services/${service.id}`} className="gt-scan-row no-underline">
              <div>
                <p className="font-semibold">{pickLocale(locale, service.title, service.titleEn)}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">{service.durationMin} min</p>
              </div>
              <p className="font-bold">{formatMoney(service.priceCents, locale)}</p>
            </Link>
          ))}
        </div>
        <Card className="mt-6">
          <h2 className="gt-h3">{isPt ? "Avaliações" : "Reviews"}</h2>
          {profile.reviews.length === 0 ? (
            <p className="mt-2 text-sm">{isPt ? "Novo · sem avaliações" : "New · no reviews"}</p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {profile.reviews.map((review) => (
                <li key={review.id}>
                  <p className="font-semibold">
                    {review.reviewer.name} · {review.rating}/5
                  </p>
                  {review.comment && <p className="text-[var(--muted)]">{review.comment}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Link href={`/report?specialistId=${profile.id}`} className="mt-4 inline-flex min-h-11 items-center text-sm text-[var(--muted)] underline underline-offset-4">
          {isPt ? "Denunciar especialista" : "Report specialist"}
        </Link>
      </div>
      <aside className="lg:sticky lg:top-[var(--header-h)] h-fit">
        <Card>
          <p className="text-sm text-[var(--muted)]">{isPt ? "Reservar com" : "Book with"} {profile.user.name}</p>
          {firstService && (
            <>
              <p className="mt-2 text-3xl font-bold">{formatMoney(firstService.priceCents, locale)}</p>
              <p className="mt-1 text-sm">
                {pickLocale(locale, firstService.title, firstService.titleEn)} · {firstService.durationMin} min
              </p>
            </>
          )}
          {!bookable ? (
            <p className="mt-3 text-sm">
              {isPt
                ? "Este perfil ainda não está liberado para reserva."
                : "This profile is not bookable yet."}
            </p>
          ) : firstService ? (
            <Link
              href={user ? `/services/${firstService.id}` : `/login?next=/specialists/${profile.id}`}
              className="gt-btn gt-btn-primary mt-4"
            >
              {user
                ? `${isPt ? "Ver horários" : "See times"} · ${formatMoney(firstService.priceCents, locale)}`
                : isPt
                  ? "Entrar para reservar"
                  : "Log in to book"}
            </Link>
          ) : (
            <p className="mt-3 text-sm">{isPt ? "Nenhum serviço publicado." : "No published service."}</p>
          )}
        </Card>
      </aside>
    </div>
  );
}
