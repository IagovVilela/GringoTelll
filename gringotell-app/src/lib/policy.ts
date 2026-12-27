import { prisma } from "@/lib/prisma";

export const DRAFT_POLICY_VERSION = "draft-unspecified";

export async function getActiveCancellationPolicy() {
  const published = await prisma.cancellationPolicy.findFirst({
    where: { isPublished: true },
    orderBy: { createdAt: "desc" },
  });
  if (published) return published;

  return prisma.cancellationPolicy.upsert({
    where: { version: DRAFT_POLICY_VERSION },
    update: {},
    create: {
      version: DRAFT_POLICY_VERSION,
      titleEn: "Cancellation policy pending approval",
      titlePt: "Política de cancelamento em definição",
      bodyEn:
        "Commercial cancellation and refund percentages are not published yet. You can request cancellation from your booking. An admin reviews refunds. Specialist no-show or platform failure is handled by support.",
      bodyPt:
        "Os percentuais comerciais de cancelamento e reembolso ainda não foram publicados. Você pode solicitar cancelamento na reserva. Um admin analisa o reembolso. No-show do especialista ou falha da plataforma é tratado pelo suporte.",
      isPublished: false,
    },
  });
}
