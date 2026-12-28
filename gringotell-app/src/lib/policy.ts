import { prisma } from "@/lib/prisma";

export const DRAFT_POLICY_VERSION = "draft-unspecified";
export const PROPOSAL_POLICY_VERSION = "proposal-unapproved-2026-12";

export async function ensureUnpublishedCancellationProposal() {
  return prisma.cancellationPolicy.upsert({
    where: { version: PROPOSAL_POLICY_VERSION },
    update: {
      isPublished: false,
    },
    create: {
      version: PROPOSAL_POLICY_VERSION,
      titleEn: "Unpublished cancellation proposal",
      titlePt: "Proposta de cancelamento não publicada",
      bodyEn:
        "Draft only, pending owner approval: full refund until 24 hours before, 50% after that, full refund if the specialist cancels or does not attend, no refund if the client does not attend, one free reschedule until 24 hours before, unused package meetings refunded proportionally, and the Brazilian CDC article 49 withdrawal right preserved.",
      bodyPt:
        "Somente rascunho, pendente de aprovação: reembolso integral até 24 horas antes, 50% depois disso, reembolso integral se o especialista cancelar ou faltar, sem reembolso se o cliente faltar, uma remarcação gratuita até 24 horas antes, encontros não realizados do pacote reembolsados proporcionalmente, e o direito de arrependimento do art. 49 do CDC preservado.",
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
  await ensureUnpublishedCancellationProposal();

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
