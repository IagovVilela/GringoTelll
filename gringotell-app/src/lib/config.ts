export const APP_CONFIG = {
  name: "GringoTell",
  tagline: "Live in Brazil, not just visit.",
  taglinePt: "Viva no Brasil, não só visite.",
  pilotCity: "Rio de Janeiro",
  pilotCategories: ["HEALTH", "BUREAUCRACY"] as const,
  platformFeePercent: 20,
  currency: "BRL",
  whatsappNumber: "+5521999999999",
} as const;

export const CATEGORY_LABELS: Record<string, { en: string; pt: string }> = {
  HEALTH: { en: "Health", pt: "Saúde" },
  BUREAUCRACY: { en: "Bureaucracy", pt: "Burocracia" },
  FOOD: { en: "Food & Dining", pt: "Gastronomia" },
  MOBILITY: { en: "Getting Around", pt: "Mobilidade" },
  WORK: { en: "Work & Rights", pt: "Trabalho" },
  EDUCATION: { en: "Education", pt: "Educação" },
};

export function formatBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}
