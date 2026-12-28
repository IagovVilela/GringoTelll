import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { pickLocale } from "@/lib/i18n";
import { Card } from "@/components/ui";
import Link from "next/link";
import { isFullyVerified, isIdentityVerified, isVideoVerified } from "@/lib/verification";
import { liveSpecialistRating } from "@/lib/ratings";

export default async function SpecialistPublicPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const locale = await getLocale();
  const isPt = locale === "pt";
  const profile = await prisma.specialistProfile.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, isDemo: true, isActive: true } },
      categoryApprovals: { include: { category: true } },
      services: { where: { isActive: true, catalogStatus: "ACTIVE" } },
    },
  });
  if (!profile || !profile.user.isActive || profile.verificationStatus !== "APPROVED") notFound();

  const rating = await liveSpecialistRating(profile.id);
  const identityOk = isIdentityVerified(profile);
  const videoOk = isVideoVerified(profile);
  const verified = isFullyVerified(profile);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold">{profile.user.name}</h1>
      <p className="mt-2 text-slate-600">{profile.bio}</p>
      {profile.user.isDemo && (
        <p className="mt-2 text-sm text-amber-800">
          {isPt ? "Perfil de demonstração." : "Demo profile."}
        </p>
      )}
      <Card className="mt-6">
        <h2 className="font-semibold">{isPt ? "Verificação" : "Verification"}</h2>
        <ul className="mt-3 space-y-1 text-sm text-slate-700">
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
        <p className="mt-2 text-sm">
          {profile.languages} · {profile.neighborhoods} · ★ {rating.ratingAvg.toFixed(1)} (
          {rating.ratingCount}) · {rating.completed} {isPt ? "concluídos" : "completed"}
        </p>
      </Card>
      {videoOk && profile.videoIntroUrl && (
        <video className="mt-6 w-full rounded-lg" src={profile.videoIntroUrl} controls />
      )}
      <div className="mt-6 space-y-2">
        {profile.services.map((service) => (
          <Link key={service.id} href={`/services/${service.id}`} className="block text-sm text-emerald-700 underline">
            {pickLocale(locale, service.title, service.titleEn)}
          </Link>
        ))}
      </div>
      <Link
        href={`/report?specialistId=${profile.id}`}
        className="mt-6 inline-block text-sm text-slate-500 underline"
      >
        {isPt ? "Denunciar especialista" : "Report specialist"}
      </Link>
    </div>
  );
}
