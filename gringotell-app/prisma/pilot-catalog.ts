import { PrismaClient } from "@prisma/client";
import { reconcileSpecialistVerification } from "./demo-verification";
import { ensureUnpublishedCancellationProposal } from "../src/lib/policy";

const prisma = new PrismaClient();

const FEATURED_TITLES = new Set([
  "Agendar consulta médica particular",
  "Acompanhamento à clínica (Go-with-me)",
  "Explicar plano de saúde e convênio",
  "CPF: orientação e acompanhamento",
  "Abertura de conta bancária",
  "RNM: orientação e acompanhamento PF",
  "Configurar PIX e pagamentos",
  "Revisão de contrato de aluguel",
  "Acompanhamento e tradução no aluguel",
  "Configurar chip ou eSIM",
  "Acompanhar agendamento de consulta particular",
  "Help book a private clinic appointment",
  "Acompanhamento e interpretação na clínica",
  "Clinic accompaniment and interpretation",
  "Acompanhar conversa sobre SUS, particular e convênio",
  "Interpret a conversation about SUS, private care and insurance",
  "Acompanhamento para tirar o CPF",
  "Accompaniment to get a CPF",
  "Acompanhamento para abrir conta bancária",
  "Accompaniment to open a bank account",
  "Acompanhamento e tradução na Polícia Federal",
  "Accompaniment and interpretation at the Federal Police",
  "Acompanhamento para configurar Pix",
  "Accompaniment to set up Pix",
  "Rental accompaniment and interpretation",
  "Set up a SIM or eSIM",
]);

function findRewrite(title: string, titleEn: string) {
  return (
    REWRITE[title] ??
    REWRITE[titleEn] ??
    Object.values(REWRITE).find((item) => item.title === title || item.titleEn === titleEn)
  );
}

const RETIRE_TITLES = new Set([
  "Orientação sobre visto de trabalho",
  "Emergência médica: o que fazer",
  "Tour gastronômico na Zona Sul",
  "Buddy para restaurante (alergias e dieta)",
  "Configurar iFood e Rappi",
  "Tour cultural: Cristo e Pão de Açúcar",
  "Noite na Lapa com segurança",
  "Guia de praias: Copacabana e Ipanema",
]);

const REWRITE: Record<
  string,
  {
    title: string;
    titleEn: string;
    description: string;
    descriptionEn: string;
    scopePt: string;
    scopeEn: string;
    regulatoryLimitPt: string;
    regulatoryLimitEn: string;
    featured?: boolean;
    catalogStatus?: "ACTIVE" | "WAITLIST" | "RETIRED";
    isActive?: boolean;
  }
> = {
  "Agendar consulta médica particular": {
    title: "Acompanhar agendamento de consulta particular",
    titleEn: "Help book a private clinic appointment",
    description:
      "Acompanho você no contato com a clínica, traduzo a conversa e ajudo a organizar horário e documentos. Não realizo diagnóstico nem tratamento.",
    descriptionEn:
      "I help you contact the clinic, interpret the conversation and organize time and documents. I do not diagnose or treat.",
    scopePt: "Acompanhamento e interpretação no agendamento.",
    scopeEn: "Accompaniment and interpretation while booking.",
    regulatoryLimitPt: "Não é serviço médico.",
    regulatoryLimitEn: "This is not a medical service.",
    featured: true,
  },
  "Acompanhamento à clínica (Go-with-me)": {
    title: "Acompanhamento e interpretação na clínica",
    titleEn: "Clinic accompaniment and interpretation",
    description:
      "Vou com você à clínica, traduzo e ajudo com documentos e pagamento. Não presto atendimento médico.",
    descriptionEn:
      "I accompany you to the clinic, interpret and help with paperwork and payment. I do not provide medical care.",
    scopePt: "Presença, tradução e apoio logístico.",
    scopeEn: "Presence, interpretation and logistics.",
    regulatoryLimitPt: "Sem diagnóstico, prescrição ou tratamento.",
    regulatoryLimitEn: "No diagnosis, prescription or treatment.",
    featured: true,
  },
  "Explicar plano de saúde e convênio": {
    title: "Acompanhar conversa sobre SUS, particular e convênio",
    titleEn: "Interpret a conversation about SUS, private care and insurance",
    description:
      "Ajudo a organizar perguntas e traduzo conversas sobre opções de atendimento. Não indico tratamento.",
    descriptionEn:
      "I help organize questions and interpret conversations about care options. I do not recommend treatment.",
    scopePt: "Interpretação e organização de informações públicas.",
    scopeEn: "Interpretation and organizing public information.",
    regulatoryLimitPt: "Não substitui médico ou corretor habilitado.",
    regulatoryLimitEn: "Does not replace a doctor or licensed broker.",
    featured: true,
  },
  "CPF: orientação e acompanhamento": {
    title: "Acompanhamento para tirar o CPF",
    titleEn: "Accompaniment to get a CPF",
    description:
      "Vou com você aos Correios ou à Receita, traduzo e ajudo a organizar documentos.",
    descriptionEn:
      "I accompany you to Correios or Receita Federal, interpret and help organize documents.",
    scopePt: "Acompanhamento presencial e tradução.",
    scopeEn: "In-person accompaniment and interpretation.",
    regulatoryLimitPt: "Não garante emissão do CPF.",
    regulatoryLimitEn: "Does not guarantee CPF issuance.",
    featured: true,
  },
  "Abertura de conta bancária": {
    title: "Acompanhamento para abrir conta bancária",
    titleEn: "Accompaniment to open a bank account",
    description:
      "Acompanho você ao banco, traduzo e ajudo com a documentação pedida pela instituição.",
    descriptionEn:
      "I accompany you to the bank, interpret and help with documents requested by the institution.",
    scopePt: "Acompanhamento e tradução.",
    scopeEn: "Accompaniment and interpretation.",
    regulatoryLimitPt: "A abertura depende do banco.",
    regulatoryLimitEn: "Account opening depends on the bank.",
    featured: true,
  },
  "RNM: orientação e acompanhamento PF": {
    title: "Acompanhamento e tradução na Polícia Federal",
    titleEn: "Accompaniment and interpretation at the Federal Police",
    description:
      "Acompanho você no atendimento da Polícia Federal e traduzo a conversa. Não presto assessoria de imigração.",
    descriptionEn:
      "I accompany you at the Federal Police appointment and interpret. I do not provide immigration advice.",
    scopePt: "Presença e interpretação.",
    scopeEn: "Presence and interpretation.",
    regulatoryLimitPt: "Não é assessoria jurídica ou migratória regulada.",
    regulatoryLimitEn: "Not regulated legal or immigration advice.",
    featured: true,
  },
  "Configurar PIX e pagamentos": {
    title: "Acompanhamento para configurar Pix",
    titleEn: "Accompaniment to set up Pix",
    description:
      "Ajudo a navegar o aplicativo do banco e traduzo as etapas para ativar Pix e pagamentos do dia a dia.",
    descriptionEn:
      "I help you navigate the bank app and interpret the steps to activate Pix and everyday payments.",
    scopePt: "Apoio prático e tradução.",
    scopeEn: "Practical support and interpretation.",
    regulatoryLimitPt: "Não movimenta dinheiro do cliente.",
    regulatoryLimitEn: "Does not move the client's money.",
    featured: true,
  },
  "Revisão de contrato de aluguel": {
    title: "Acompanhamento e tradução no aluguel",
    titleEn: "Rental accompaniment and interpretation",
    description:
      "Acompanho visitas ou conversas sobre aluguel e traduzo. Não faço análise jurídica do contrato.",
    descriptionEn:
      "I accompany viewings or rental conversations and interpret. I do not provide legal review of the lease.",
    scopePt: "Acompanhamento e tradução.",
    scopeEn: "Accompaniment and interpretation.",
    regulatoryLimitPt: "Sem garantia de encontrar imóvel e sem análise jurídica.",
    regulatoryLimitEn: "No guarantee of finding a property and no legal analysis.",
    featured: true,
  },
  "Revisão básica de contrato de trabalho": {
    title: "Acompanhamento e tradução em conversa trabalhista",
    titleEn: "Employment conversation accompaniment and interpretation",
    description:
      "Traduzo conversas sobre trabalho e ajudo a organizar documentos. Não faço análise jurídica.",
    descriptionEn:
      "I interpret work-related conversations and help organize documents. I do not provide legal analysis.",
    scopePt: "Tradução e organização.",
    scopeEn: "Interpretation and organization.",
    regulatoryLimitPt: "Sem parecer jurídico.",
    regulatoryLimitEn: "No legal opinion.",
    catalogStatus: "WAITLIST",
  },
};

async function main() {
  await prisma.category.updateMany({
    where: { slug: { in: ["HEALTH", "BUREAUCRACY"] } },
    data: { isFeatured: true, isActive: true },
  });
  await prisma.category.updateMany({
    where: { slug: { in: ["FOOD", "LEISURE"] } },
    data: { isFeatured: false },
  });
  await prisma.category.updateMany({
    where: { slug: { in: ["MOBILITY", "WORK", "EDUCATION", "SAFETY"] } },
    data: { isFeatured: false },
  });

  const services = await prisma.service.findMany();
  for (const service of services) {
    const rewrite = findRewrite(service.title, service.titleEn);
    const retire = RETIRE_TITLES.has(service.title) || RETIRE_TITLES.has(service.titleEn);
    const featured =
      FEATURED_TITLES.has(service.title) ||
      FEATURED_TITLES.has(service.titleEn) ||
      FEATURED_TITLES.has(rewrite?.title ?? "") ||
      FEATURED_TITLES.has(rewrite?.titleEn ?? "") ||
      Boolean(rewrite?.featured);

    await prisma.service.update({
      where: { id: service.id },
      data: {
        ...(rewrite
          ? {
              title: rewrite.title,
              titleEn: rewrite.titleEn,
              description: rewrite.description,
              descriptionEn: rewrite.descriptionEn,
              scopePt: rewrite.scopePt,
              scopeEn: rewrite.scopeEn,
              regulatoryLimitPt: rewrite.regulatoryLimitPt,
              regulatoryLimitEn: rewrite.regulatoryLimitEn,
            }
          : {}),
        isFeatured: featured && !retire,
        catalogStatus: retire
          ? "RETIRED"
          : rewrite?.catalogStatus ?? (featured ? "ACTIVE" : "WAITLIST"),
        isActive: retire ? false : service.isActive,
      },
    });
  }

  const bureaucracy = await prisma.category.findUnique({ where: { slug: "BUREAUCRACY" } });
  const carlos = await prisma.user.findUnique({
    where: { email: "carlos@example.com" },
    include: { specialistProfile: true },
  });
  if (bureaucracy && carlos?.specialistProfile) {
    const existingSim = await prisma.service.findFirst({
      where: {
        specialistId: carlos.specialistProfile.id,
        OR: [{ title: "Configurar chip ou eSIM" }, { titleEn: "Set up a SIM or eSIM" }],
      },
    });
    if (!existingSim) {
      await prisma.service.create({
        data: {
          specialistId: carlos.specialistProfile.id,
          categoryId: bureaucracy.id,
          title: "Configurar chip ou eSIM",
          titleEn: "Set up a SIM or eSIM",
          description:
            "Acompanho a compra e ativação do chip ou eSIM e traduzo o atendimento na loja.",
          descriptionEn:
            "I accompany SIM or eSIM purchase and activation, and interpret at the store.",
          scopePt: "Acompanhamento e tradução.",
          scopeEn: "Accompaniment and interpretation.",
          regulatoryLimitPt: "A ativação depende da operadora.",
          regulatoryLimitEn: "Activation depends on the carrier.",
          priceCents: 12000,
          durationMin: 60,
          isFeatured: true,
          catalogStatus: "ACTIVE",
        },
      });
    }
  }

  const packages = [
    {
      slug: "first-3-days",
      title: "Primeiros 3 Dias",
      titleEn: "First 3 Days",
      description:
        "Chegada acompanhada: CPF, banco, chip, Pix e compras essenciais com um especialista.",
      descriptionEn:
        "Assisted arrival: CPF, bank, SIM, Pix and essential shopping with one specialist.",
      includesPt: "CPF; banco; chip/eSIM; Pix; mercado/farmácia",
      includesEn: "CPF; bank; SIM/eSIM; Pix; market/pharmacy",
      excludesPt: "Taxas oficiais, transporte próprio do cliente e serviços médicos ou jurídicos",
      excludesEn: "Official fees, client transport, medical or legal services",
      priceCents: 55000,
      durationLabelPt: "Até 3 dias, em etapas",
      durationLabelEn: "Up to 3 days, in steps",
      sortOrder: 0,
      steps: [
        ["CPF", "CPF", "Acompanhar e traduzir o pedido de CPF.", "Accompany and interpret the CPF request.", 120],
        ["Chip ou eSIM", "SIM or eSIM", "Acompanhar compra e ativação.", "Accompany purchase and activation.", 60],
        ["Banco e Pix", "Bank and Pix", "Acompanhar abertura de conta e Pix.", "Accompany account opening and Pix.", 120],
      ],
    },
    {
      slug: "health-setup",
      title: "Configuração de Saúde",
      titleEn: "Health Setup",
      description:
        "Acompanhamento e interpretação para entender opções de atendimento e ir à primeira consulta.",
      descriptionEn:
        "Accompaniment and interpretation to understand care options and attend a first appointment.",
      includesPt: "Conversa sobre opções; agendamento; acompanhamento à clínica",
      includesEn: "Options conversation; booking help; clinic accompaniment",
      excludesPt: "Diagnóstico, tratamento, exames e pagamento da consulta",
      excludesEn: "Diagnosis, treatment, exams and appointment fees",
      priceCents: 40000,
      durationLabelPt: "1 a 2 encontros",
      durationLabelEn: "1 to 2 meetings",
      sortOrder: 1,
      steps: [
        ["Opções de atendimento", "Care options", "Traduzir conversa sobre SUS, particular e convênio.", "Interpret a conversation about SUS, private care and insurance.", 45],
        ["Consulta acompanhada", "Accompanied appointment", "Agendar e acompanhar a clínica.", "Help book and accompany the clinic visit.", 120],
      ],
    },
    {
      slug: "first-30-days",
      title: "Primeiros 30 Dias",
      titleEn: "First 30 Days",
      description:
        "Instalação completa: documentos quando aplicável, banco, saúde, aluguel e rotina do bairro.",
      descriptionEn:
        "Full settling-in: documents when applicable, bank, health, rental conversations and neighborhood routine.",
      includesPt: "Tudo do First 3 Days; saúde; aluguel; rotina do bairro",
      includesEn: "Everything in First 3 Days; health; rental help; neighborhood routine",
      excludesPt: "Aprovação de visto/RNM, análise jurídica e atendimento médico",
      excludesEn: "Visa/RNM approval, legal analysis and medical care",
      priceCents: 180000,
      durationLabelPt: "Até 30 dias, em etapas",
      durationLabelEn: "Up to 30 days, in steps",
      sortOrder: 2,
      steps: [
        ["Chegada", "Arrival", "CPF, chip, banco e Pix.", "CPF, SIM, bank and Pix.", 240],
        ["Saúde", "Health", "Acompanhamento e interpretação na primeira consulta.", "Accompaniment and interpretation at the first appointment.", 120],
        ["Moradia", "Housing", "Acompanhamento e tradução no aluguel, sem garantia de encontrar imóvel e sem análise jurídica.", "Rental accompaniment and interpretation, with no guarantee of finding a property and no legal analysis.", 120],
        ["Bairro", "Neighborhood", "Rotina local, transporte e segurança básica.", "Local routine, transport and basic safety.", 180],
      ],
    },
  ] as const;

  for (const pkg of packages) {
    const row = await prisma.package.upsert({
      where: { slug: pkg.slug },
      update: {
        title: pkg.title,
        titleEn: pkg.titleEn,
        description: pkg.description,
        descriptionEn: pkg.descriptionEn,
        includesPt: pkg.includesPt,
        includesEn: pkg.includesEn,
        excludesPt: pkg.excludesPt,
        excludesEn: pkg.excludesEn,
        priceCents: pkg.priceCents,
        durationLabelPt: pkg.durationLabelPt,
        durationLabelEn: pkg.durationLabelEn,
        sortOrder: pkg.sortOrder,
        isActive: true,
      },
      create: {
        slug: pkg.slug,
        title: pkg.title,
        titleEn: pkg.titleEn,
        description: pkg.description,
        descriptionEn: pkg.descriptionEn,
        includesPt: pkg.includesPt,
        includesEn: pkg.includesEn,
        excludesPt: pkg.excludesPt,
        excludesEn: pkg.excludesEn,
        priceCents: pkg.priceCents,
        durationLabelPt: pkg.durationLabelPt,
        durationLabelEn: pkg.durationLabelEn,
        sortOrder: pkg.sortOrder,
      },
    });

    const existingSteps = await prisma.packageStep.findMany({
      where: { packageId: row.id },
      orderBy: { sortOrder: "asc" },
    });
    if (existingSteps.length === 0) {
      await prisma.packageStep.createMany({
        data: pkg.steps.map((step, index) => ({
          packageId: row.id,
          sortOrder: index,
          title: step[0],
          titleEn: step[1],
          description: step[2],
          descriptionEn: step[3],
          durationMin: step[4],
        })),
      });
    } else {
      for (const [index, step] of pkg.steps.entries()) {
        const current = existingSteps[index];
        if (!current) continue;
        await prisma.packageStep.update({
          where: { id: current.id },
          data: {
            title: step[0],
            titleEn: step[1],
            description: step[2],
            descriptionEn: step[3],
            durationMin: step[4],
          },
        });
      }
    }
  }

  const playbookLinks: Record<string, { officialLinks: string; relatedTitleEn?: string; packageSlug?: string }> = {
    "get-cpf-brazil": {
      officialLinks: JSON.stringify([
        { label: "Receita Federal", url: "https://www.gov.br/receitafederal" },
      ]),
      relatedTitleEn: "Accompaniment to get a CPF",
      packageSlug: "first-3-days",
    },
    "open-bank-account": {
      officialLinks: JSON.stringify([
        { label: "Banco Central", url: "https://www.bcb.gov.br" },
      ]),
      relatedTitleEn: "Accompaniment to open a bank account",
      packageSlug: "first-3-days",
    },
    "pix-pagamentos": {
      officialLinks: JSON.stringify([
        { label: "Pix — Banco Central", url: "https://www.bcb.gov.br/estabilidadefinanceira/pix" },
      ]),
      relatedTitleEn: "Accompaniment to set up Pix",
      packageSlug: "first-3-days",
    },
    "chip-celular-brasil": {
      officialLinks: JSON.stringify([{ label: "Anatel", url: "https://www.gov.br/anatel" }]),
      relatedTitleEn: "Set up a SIM or eSIM",
      packageSlug: "first-3-days",
    },
    "book-doctor-rio": {
      officialLinks: JSON.stringify([{ label: "SUS", url: "https://www.gov.br/saude" }]),
      relatedTitleEn: "Clinic accompaniment and interpretation",
      packageSlug: "health-setup",
    },
    "health-insurance-brazil": {
      officialLinks: JSON.stringify([{ label: "ANS", url: "https://www.gov.br/ans" }]),
      relatedTitleEn: "Interpret a conversation about SUS, private care and insurance",
      packageSlug: "health-setup",
    },
    "rnm-federal-police": {
      officialLinks: JSON.stringify([
        { label: "Polícia Federal", url: "https://www.gov.br/pf" },
      ]),
      relatedTitleEn: "Accompaniment and interpretation at the Federal Police",
      packageSlug: "first-30-days",
    },
    "alugar-apartamento-rio": {
      officialLinks: JSON.stringify([{ label: "Gov.br", url: "https://www.gov.br" }]),
      relatedTitleEn: "Rental accompaniment and interpretation",
      packageSlug: "first-30-days",
    },
    "numeros-emergencia": {
      officialLinks: JSON.stringify([
        { label: "SAMU 192", url: "https://www.gov.br/saude" },
        { label: "Emergência 190 / 193", url: "https://www.gov.br" },
      ]),
    },
  };

  for (const [slug, meta] of Object.entries(playbookLinks)) {
    const service = meta.relatedTitleEn
      ? await prisma.service.findFirst({ where: { titleEn: meta.relatedTitleEn, isActive: true } })
      : null;
    const pkg = meta.packageSlug
      ? await prisma.package.findUnique({ where: { slug: meta.packageSlug } })
      : null;
    await prisma.playbook.updateMany({
      where: { slug },
      data: {
        lastReviewedAt: new Date("2026-12-27"),
        officialLinks: meta.officialLinks,
        relatedServiceId: service?.id,
        relatedPackageId: pkg?.id,
      },
    });
  }

  await prisma.playbook.updateMany({
    where: { slug: "numeros-emergencia" },
    data: {
      summary:
        "O que fazer em emergência médica e quais números ligar: SAMU 192, polícia 190 e bombeiros 193.",
      summaryEn:
        "What to do in a medical emergency and which numbers to call: SAMU 192, police 190 and fire 193.",
      content:
        `# Emergência médica: o que fazer\n\nEste guia é gratuito. GringoTell não presta atendimento médico.\n\n## Passos\n- Ligue 192 (SAMU) se houver risco de vida.\n- Diga o endereço completo, o que aconteceu e se a pessoa está consciente.\n- 190 é polícia. 193 é bombeiros.\n- Vá a uma UPA ou hospital só se for seguro se deslocar.\n- Depois da emergência, um especialista pode acompanhar e traduzir em consulta, sem diagnosticar.`,
      contentEn:
        `# Medical emergency: what to do\n\nThis guide is free. GringoTell does not provide medical care.\n\n## Steps\n- Call 192 (SAMU) if life is at risk.\n- Give the full address, what happened, and whether the person is conscious.\n- 190 is police. 193 is the fire department.\n- Go to an urgent care unit or hospital only if it is safe to travel.\n- After the emergency, a specialist can accompany and interpret at an appointment, without diagnosing.`,
    },
  });

  const specialists = await prisma.specialistProfile.findMany({
    include: { user: true, services: true },
  });
  const categories = await prisma.category.findMany();
  for (const specialist of specialists) {
    if (specialist.verificationStatus === "APPROVED" && !specialist.verifiedAt) {
      await prisma.specialistProfile.update({
        where: { id: specialist.id },
        data: {
          verifiedAt: new Date(),
          verifiedLanguages: true,
          verifiedExperience: true,
          neighborhoods: specialist.neighborhoods || "Copacabana, Ipanema, Botafogo",
        },
      });
    }

    const slugs = specialist.categories
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    for (const slug of slugs) {
      const category = categories.find((item) => item.slug === slug);
      if (!category) continue;
      await prisma.specialistCategoryApproval.upsert({
        where: {
          specialistId_categoryId: {
            specialistId: specialist.id,
            categoryId: category.id,
          },
        },
        update: {
          status: specialist.verificationStatus === "APPROVED" ? "APPROVED" : "PENDING",
        },
        create: {
          specialistId: specialist.id,
          categoryId: category.id,
          status: specialist.verificationStatus === "APPROVED" ? "APPROVED" : "PENDING",
          reviewedAt: specialist.verificationStatus === "APPROVED" ? new Date() : null,
        },
      });
    }

    const rules = await prisma.availabilityRule.count({ where: { specialistId: specialist.id } });
    if (rules === 0 && specialist.verificationStatus === "APPROVED") {
      await prisma.availabilityRule.createMany({
        data: [1, 2, 3, 4, 5].map((weekday) => ({
          specialistId: specialist.id,
          weekday,
          startMinute: 9 * 60,
          endMinute: 18 * 60,
        })),
      });
    }
  }

  await ensureUnpublishedCancellationProposal();
  await reconcileSpecialistVerification(prisma);

  await prisma.cancellationPolicy.upsert({
    where: { version: "draft-unspecified" },
    update: {},
    create: {
      version: "draft-unspecified",
      titleEn: "Cancellation policy pending approval",
      titlePt: "Política de cancelamento em definição",
      bodyEn:
        "Commercial cancellation and refund percentages are not published yet. You can request cancellation from your booking. An admin reviews refunds.",
      bodyPt:
        "Os percentuais comerciais de cancelamento e reembolso ainda não foram publicados. Você pode solicitar cancelamento na reserva. Um admin analisa o reembolso.",
      isPublished: false,
    },
  });

  const activeServices = await prisma.service.findMany({
    where: { isActive: true, catalogStatus: "ACTIVE" },
    include: { _count: { select: { bookings: true } } },
    orderBy: { createdAt: "asc" },
  });
  const grouped = new Map<string, typeof activeServices>();
  for (const service of activeServices) {
    const key = `${service.specialistId}::${service.titleEn}`;
    const list = grouped.get(key) ?? [];
    list.push(service);
    grouped.set(key, list);
  }
  for (const group of grouped.values()) {
    if (group.length < 2) continue;
    const ranked = [...group].sort((a, b) => {
      if (b._count.bookings !== a._count.bookings) {
        return b._count.bookings - a._count.bookings;
      }
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
    for (const duplicate of ranked.slice(1)) {
      await prisma.service.update({
        where: { id: duplicate.id },
        data: { isActive: false, catalogStatus: "RETIRED", isFeatured: false },
      });
    }
  }

  const first30 = await prisma.service.findFirst({
    where: { titleEn: { contains: "First 30 Days" } },
  });
  if (first30) {
    await prisma.service.update({
      where: { id: first30.id },
      data: { isActive: false, catalogStatus: "RETIRED", isFeatured: false },
    });
  }

  console.log("Pilot catalog sync completed");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
