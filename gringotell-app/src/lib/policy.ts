import { prisma } from "@/lib/prisma";

export const DRAFT_POLICY_VERSION = "draft-unspecified";
export const PROPOSAL_POLICY_VERSION = "proposal-unapproved-2026-12";
export const PUBLISHED_POLICY_VERSION = "rio-pilot-2026-12-28";

const PUBLISHED_POLICY = {
  version: PUBLISHED_POLICY_VERSION,
  titleEn: "Cancellation and refunds",
  titlePt: "Cancelamento e reembolso",
  bodyEn:
    "Full refund until 24 hours before the appointment. After that, 50% refund. Full refund if the specialist cancels or does not attend. No refund if the client does not attend. One free reschedule until 24 hours before. Unused package meetings are refunded proportionally. The Brazilian CDC article 49 withdrawal right is preserved: full refund within 7 days of payment if the service has not started.",
  bodyPt:
    "Reembolso integral até 24 horas antes do atendimento. Depois disso, reembolso de 50%. Reembolso integral se o especialista cancelar ou faltar. Sem reembolso se o cliente faltar. Uma remarcação gratuita até 24 horas antes. Encontros não realizados do pacote são reembolsados proporcionalmente. O direito de arrependimento do art. 49 do CDC é preservado: reembolso integral em até 7 dias do pagamento se o serviço ainda não começou.",
  isPublished: true,
  fullRefundHours: 24,
  partialRefundPct: 50,
  specialistCancelFullRefund: true,
  clientNoShowRefundPct: 0,
  freeRescheduleHours: 24,
  packageUnusedProportional: true,
  cdcWithdrawalDays: 7,
} as const;

export async function ensurePublishedCancellationPolicy() {
  await prisma.cancellationPolicy.updateMany({
    where: { isPublished: true, version: { not: PUBLISHED_POLICY_VERSION } },
    data: { isPublished: false },
  });

  return prisma.cancellationPolicy.upsert({
    where: { version: PUBLISHED_POLICY_VERSION },
    update: { ...PUBLISHED_POLICY },
    create: { ...PUBLISHED_POLICY },
  });
}

export async function ensureUnpublishedCancellationProposal() {
  return prisma.cancellationPolicy.upsert({
    where: { version: PROPOSAL_POLICY_VERSION },
    update: {},
    create: {
      version: PROPOSAL_POLICY_VERSION,
      titleEn: "Unpublished cancellation proposal",
      titlePt: "Proposta de cancelamento não publicada",
      bodyEn: PUBLISHED_POLICY.bodyEn,
      bodyPt: PUBLISHED_POLICY.bodyPt,
      isPublished: false,
      fullRefundHours: 24,
      partialRefundPct: 50,
      specialistCancelFullRefund: true,
      clientNoShowRefundPct: 0,
      freeRescheduleHours: 24,
      packageUnusedProportional: true,
      cdcWithdrawalDays: 7,
    },
  });
}

export function publicCancellationPolicy(policy: {
  version: string;
  titleEn: string;
  titlePt: string;
  bodyEn: string;
  bodyPt: string;
  isPublished: boolean;
  fullRefundHours: number | null;
  partialRefundPct: number | null;
  specialistCancelFullRefund: boolean;
  clientNoShowRefundPct: number;
  freeRescheduleHours: number | null;
  packageUnusedProportional: boolean;
  cdcWithdrawalDays: number;
}) {
  if (!policy.isPublished) {
    return {
      version: policy.version,
      titleEn: policy.titleEn,
      titlePt: policy.titlePt,
      bodyEn: policy.bodyEn,
      bodyPt: policy.bodyPt,
      isPublished: false as const,
    };
  }
  return policy;
}

export async function getActiveCancellationPolicy() {
  await ensurePublishedCancellationPolicy();

  const published = await prisma.cancellationPolicy.findFirst({
    where: { isPublished: true },
    orderBy: { createdAt: "desc" },
  });
  if (published) return published;

  return prisma.cancellationPolicy.upsert({
    where: { version: DRAFT_POLICY_VERSION },
    update: { isPublished: false },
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
