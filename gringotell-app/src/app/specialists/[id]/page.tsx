import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/locale";
import { pickLocale } from "@/lib/i18n";
import { Card } from "@/components/ui";
import Link from "next/link";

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
      user: { select: { name: true } },
      categoryApprovals: { include: { category: true } },
      reviews: { take: 8, orderBy: { createdAt: "desc" } },
      _count: { select: { bookings: { where: { status: "COMPLETED", isDemo: false } } } },
    },
  });
  if (!profile || profile.verificationStatus !== "APPROVED") notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold">{profile.user.name}</h1>
      <p className="mt-2 text-slate-600">{profile.bio}</p>
      <Card className="mt-6">
        <h2 className="font-semibold">{isPt ? "Verificação" : "Verification"}</h2>
        <ul className="mt-3 space-y-1 text-sm text-slate-700">
          <li>{isPt ? "Identidade conferida pelo admin" : "Identity checked by admin"}</li>
          {profile.verifiedLanguages && <li>{isPt ? "Idiomas conferidos" : "Languages checked"}</li>}
          {profile.verifiedExperience && <li>{isPt ? "Experiência conferida" : "Experience checked"}</li>}
          {profile.verifiedAt && (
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
          {profile.languages} · {profile.neighborhoods} · ★ {profile.ratingAvg.toFixed(1)} (
          {profile.ratingCount}) · {profile._count.bookings} {isPt ? "concluídos" : "completed"}
        </p>
      </Card>
      {profile.videoIntroUrl && (
        <video className="mt-6 w-full rounded-lg" src={profile.videoIntroUrl} controls />
      )}
      <Link href="/report" className="mt-6 inline-block text-sm text-slate-500 underline">
        {isPt ? "Denunciar especialista" : "Report specialist"}
      </Link>
    </div>
  );
}
