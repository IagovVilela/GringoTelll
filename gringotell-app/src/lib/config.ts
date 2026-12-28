export const APP_CONFIG = {
  name: "GringoTell",
  tagline: "Assisted arrival in Rio.",
  taglinePt: "Chegada acompanhada no Rio.",
  pilotCity: "Rio de Janeiro",
  /** Reference slugs for pilot launch; live labels come from the Category table. */
  pilotCategories: [
    "HEALTH",
    "BUREAUCRACY",
    "FOOD",
    "MOBILITY",
    "WORK",
    "EDUCATION",
    "LEISURE",
    "SAFETY",
  ] as const,
  platformFeePercent: 20,
  currency: "BRL",
  whatsappNumber: "+5521999999999",
  timezone: "America/Sao_Paulo",
  featuredCategories: ["HEALTH", "BUREAUCRACY"] as const,
  payoutHoldHours: 48,
  checkoutHoldMinutes: 30,
  bookingBufferMin: 0,
} as const;

export const CATEGORY_LABELS: Record<string, { en: string; pt: string }> = {
  HEALTH: { en: "Health", pt: "Saúde" },
  BUREAUCRACY: { en: "Bureaucracy", pt: "Burocracia" },
  FOOD: { en: "Food & Dining", pt: "Gastronomia" },
  MOBILITY: { en: "Getting Around", pt: "Mobilidade" },
  WORK: { en: "Work & Rights", pt: "Trabalho" },
  EDUCATION: { en: "Education", pt: "Educação" },
  LEISURE: { en: "Culture & Leisure", pt: "Cultura e lazer" },
  SAFETY: { en: "Safety", pt: "Segurança" },
};

export function formatBRL(cents: number, locale: "en" | "pt" = "pt"): string {
  return new Intl.NumberFormat(locale === "pt" ? "pt-BR" : "en-US", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}
