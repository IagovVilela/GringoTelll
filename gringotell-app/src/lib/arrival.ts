export const ARRIVAL_TASKS = [
  {
    key: "cpf",
    titleEn: "Get a CPF",
    titlePt: "Tirar o CPF",
    playbookSlug: "get-cpf-brazil",
    serviceHint: "CPF",
    packageSlug: "first-3-days",
  },
  {
    key: "sim",
    titleEn: "Set up a SIM or eSIM",
    titlePt: "Configurar chip ou eSIM",
    playbookSlug: "chip-celular-brasil",
    serviceHint: "SIM",
    packageSlug: "first-3-days",
  },
  {
    key: "bank",
    titleEn: "Open a bank account",
    titlePt: "Abrir conta bancária",
    playbookSlug: "open-bank-account",
    serviceHint: "bank",
    packageSlug: "first-3-days",
  },
  {
    key: "pix",
    titleEn: "Set up Pix and payments",
    titlePt: "Configurar Pix e pagamentos",
    playbookSlug: "pix-pagamentos",
    serviceHint: "PIX",
    packageSlug: "first-3-days",
  },
  {
    key: "health",
    titleEn: "Arrange a first clinic visit",
    titlePt: "Organizar a primeira consulta",
    playbookSlug: "book-doctor-rio",
    serviceHint: "clinic",
    packageSlug: "health-setup",
  },
  {
    key: "housing",
    titleEn: "Get help with rental conversations",
    titlePt: "Acompanhar conversas de aluguel",
    playbookSlug: "alugar-apartamento-rio",
    serviceHint: "aluguel",
    packageSlug: "first-30-days",
  },
  {
    key: "rnm",
    titleEn: "Accompaniment at the Federal Police",
    titlePt: "Acompanhamento na Polícia Federal",
    playbookSlug: "rnm-federal-police",
    serviceHint: "RNM",
    packageSlug: "first-30-days",
  },
  {
    key: "safety",
    titleEn: "Learn emergency numbers",
    titlePt: "Aprender números de emergência",
    playbookSlug: "numeros-emergencia",
    serviceHint: null,
    packageSlug: null,
  },
] as const;

export function tasksForAnswers(tasks: string[]) {
  const selected = new Set(tasks);
  return ARRIVAL_TASKS.filter((task) => selected.size === 0 || selected.has(task.key)).map(
    (task, index) => ({
      key: task.key,
      titleEn: task.titleEn,
      titlePt: task.titlePt,
      playbookSlug: task.playbookSlug,
      serviceHint: task.serviceHint,
      packageSlug: task.packageSlug,
      sortOrder: index,
    }),
  );
}
