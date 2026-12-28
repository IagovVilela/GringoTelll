import { PrismaClient, DisputeStatus, UserRole, VerificationStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { spawnSync } from "node:child_process";
import { shouldSeedDemoAccounts } from "../src/lib/demo";

const prisma = new PrismaClient();

const CATEGORY_SEEDS = [
  { slug: "HEALTH", name: "Saúde", nameEn: "Health", sortOrder: 0 },
  { slug: "BUREAUCRACY", name: "Burocracia", nameEn: "Bureaucracy", sortOrder: 1 },
  { slug: "FOOD", name: "Gastronomia", nameEn: "Food & Dining", sortOrder: 2 },
  { slug: "MOBILITY", name: "Mobilidade", nameEn: "Getting Around", sortOrder: 3 },
  { slug: "WORK", name: "Trabalho", nameEn: "Work & Rights", sortOrder: 4 },
  { slug: "EDUCATION", name: "Educação", nameEn: "Education", sortOrder: 5 },
  { slug: "LEISURE", name: "Cultura e lazer", nameEn: "Culture & Leisure", sortOrder: 6 },
  { slug: "SAFETY", name: "Segurança", nameEn: "Safety", sortOrder: 7 },
] as const;

const SERVICE_TITLE_ALIASES: Record<string, { title: string; titleEn: string }> = {
  "Agendar consulta médica particular": {
    title: "Acompanhar agendamento de consulta particular",
    titleEn: "Help book a private clinic appointment",
  },
  "Acompanhamento à clínica (Go-with-me)": {
    title: "Acompanhamento e interpretação na clínica",
    titleEn: "Clinic accompaniment and interpretation",
  },
  "Explicar plano de saúde e convênio": {
    title: "Acompanhar conversa sobre SUS, particular e convênio",
    titleEn: "Interpret a conversation about SUS, private care and insurance",
  },
  "CPF: orientação e acompanhamento": {
    title: "Acompanhamento para tirar o CPF",
    titleEn: "Accompaniment to get a CPF",
  },
  "Abertura de conta bancária": {
    title: "Acompanhamento para abrir conta bancária",
    titleEn: "Accompaniment to open a bank account",
  },
  "RNM: orientação e acompanhamento PF": {
    title: "Acompanhamento e tradução na Polícia Federal",
    titleEn: "Accompaniment and interpretation at the Federal Police",
  },
  "Configurar PIX e pagamentos": {
    title: "Acompanhamento para configurar Pix",
    titleEn: "Accompaniment to set up Pix",
  },
  "Revisão de contrato de aluguel": {
    title: "Acompanhamento e tradução no aluguel",
    titleEn: "Rental accompaniment and interpretation",
  },
  "Revisão básica de contrato de trabalho": {
    title: "Acompanhamento e tradução em conversa trabalhista",
    titleEn: "Employment conversation accompaniment and interpretation",
  },
};

const DEMO_VERIFICATION = {
  videoIntroUrl:
    "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
} as const;

async function runCatalog() {
  const catalog = spawnSync("npx", ["tsx", "prisma/pilot-catalog.ts"], {
    stdio: "inherit",
    shell: true,
  });
  if (catalog.status !== 0) {
    throw new Error("Pilot catalog sync failed");
  }
}

async function main() {
  if (!shouldSeedDemoAccounts()) {
    console.log("Demo accounts skipped: production seed will not recreate or restore demo credentials.");
    await runCatalog();
    return;
  }

  const passwordHash = await bcrypt.hash("password123", 12);

  const categoryIds: Record<string, string> = {};
  for (const cat of CATEGORY_SEEDS) {
    const row = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, nameEn: cat.nameEn, sortOrder: cat.sortOrder },
      create: cat,
    });
    categoryIds[cat.slug] = row.id;
  }

  const admin = await prisma.user.upsert({
    where: { email: "admin@gringotell.com" },
    update: {},
    create: {
      email: "admin@gringotell.com",
      passwordHash,
      name: "Admin GringoTell",
      role: UserRole.ADMIN,
    },
  });

  const foreigner = await prisma.user.upsert({
    where: { email: "john@example.com" },
    update: {},
    create: {
      email: "john@example.com",
      passwordHash,
      name: "John Smith",
      role: UserRole.FOREIGNER,
      nationality: "USA",
      phone: "+1 555 0100",
    },
  });

  const specialistUser = await prisma.user.upsert({
    where: { email: "maria@example.com" },
    update: {},
    create: {
      email: "maria@example.com",
      passwordHash,
      name: "Maria Silva",
      role: UserRole.SPECIALIST,
      phone: "+55 21 99999-0001",
    },
  });

  const specialist2User = await prisma.user.upsert({
    where: { email: "carlos@example.com" },
    update: {},
    create: {
      email: "carlos@example.com",
      passwordHash,
      name: "Carlos Mendes",
      role: UserRole.SPECIALIST,
      phone: "+55 21 99999-0002",
    },
  });

  const mariaProfile = await prisma.specialistProfile.upsert({
    where: { userId: specialistUser.id },
    update: {},
    create: {
      userId: specialistUser.id,
      bio: "Assistente de saúde bilíngue com 5 anos ajudando expatriados no Rio. Experiência em clínicas internacionais e agendamento SUS/particular.",
      languages: "Portuguese, English, Spanish",
      city: "Rio de Janeiro",
      categories: "HEALTH",
      verificationStatus: VerificationStatus.APPROVED,
      ratingAvg: 4.8,
      ratingCount: 24,
    },
  });

  const carlosProfile = await prisma.specialistProfile.upsert({
    where: { userId: specialist2User.id },
    update: {},
    create: {
      userId: specialist2User.id,
      bio: "Especialista em burocracia para estrangeiros. Ajudo com CPF, conta bancária, RNM e contratos de aluguel. Atendo presencialmente na Zona Sul.",
      languages: "Portuguese, English, French",
      city: "Rio de Janeiro",
      categories: "BUREAUCRACY",
      verificationStatus: VerificationStatus.APPROVED,
      ratingAvg: 4.9,
      ratingCount: 31,
    },
  });

  const mobilityUser = await prisma.user.upsert({
    where: { email: "pedro@example.com" },
    update: {},
    create: {
      email: "pedro@example.com",
      passwordHash,
      name: "Pedro Alves",
      role: UserRole.SPECIALIST,
      phone: "+55 21 99999-0004",
    },
  });

  const pedroProfile = await prisma.specialistProfile.upsert({
    where: { userId: mobilityUser.id },
    update: {
      verificationStatus: VerificationStatus.APPROVED,
      categories: "MOBILITY,SAFETY",
    },
    create: {
      userId: mobilityUser.id,
      bio: "Especialista em mobilidade urbana no Rio. Ajudo com ônibus, metrô, Uber/99 e rotas seguras para recém-chegados.",
      languages: "Portuguese, English",
      city: "Rio de Janeiro",
      categories: "MOBILITY,SAFETY",
      verificationStatus: VerificationStatus.APPROVED,
      ratingAvg: 4.7,
      ratingCount: 18,
    },
  });

  const foodUser = await prisma.user.upsert({
    where: { email: "julia@example.com" },
    update: {},
    create: {
      email: "julia@example.com",
      passwordHash,
      name: "Julia Ferreira",
      role: UserRole.SPECIALIST,
      phone: "+55 21 99999-0005",
    },
  });

  const juliaProfile = await prisma.specialistProfile.upsert({
    where: { userId: foodUser.id },
    update: { verificationStatus: VerificationStatus.APPROVED, categories: "FOOD" },
    create: {
      userId: foodUser.id,
      bio: "Foodie bilíngue que leva estrangeiros a feiras, restaurantes locais e ajuda com alergias e restrições alimentares.",
      languages: "Portuguese, English, Italian",
      city: "Rio de Janeiro",
      categories: "FOOD",
      verificationStatus: VerificationStatus.APPROVED,
      ratingAvg: 4.9,
      ratingCount: 22,
    },
  });

  const workUser = await prisma.user.upsert({
    where: { email: "rafael@example.com" },
    update: {},
    create: {
      email: "rafael@example.com",
      passwordHash,
      name: "Rafael Santos",
      role: UserRole.SPECIALIST,
      phone: "+55 21 99999-0006",
    },
  });

  const rafaelProfile = await prisma.specialistProfile.upsert({
    where: { userId: workUser.id },
    update: { verificationStatus: VerificationStatus.APPROVED, categories: "WORK" },
    create: {
      userId: workUser.id,
      bio: "Consultor de carreira e direitos trabalhistas para estrangeiros. Experiência com vistos de trabalho e contratos CLT/PJ.",
      languages: "Portuguese, English",
      city: "Rio de Janeiro",
      categories: "WORK",
      verificationStatus: VerificationStatus.APPROVED,
      ratingAvg: 4.6,
      ratingCount: 15,
    },
  });

  const educationUser = await prisma.user.upsert({
    where: { email: "lucia@example.com" },
    update: {},
    create: {
      email: "lucia@example.com",
      passwordHash,
      name: "Lucia Oliveira",
      role: UserRole.SPECIALIST,
      phone: "+55 21 99999-0007",
    },
  });

  const luciaProfile = await prisma.specialistProfile.upsert({
    where: { userId: educationUser.id },
    update: { verificationStatus: VerificationStatus.APPROVED, categories: "EDUCATION" },
    create: {
      userId: educationUser.id,
      bio: "Pedagoga com foco em matrículas escolares, cursos de português e validação de diplomas para famílias expatriadas.",
      languages: "Portuguese, English, Spanish",
      city: "Rio de Janeiro",
      categories: "EDUCATION",
      verificationStatus: VerificationStatus.APPROVED,
      ratingAvg: 4.8,
      ratingCount: 19,
    },
  });

  const leisureUser = await prisma.user.upsert({
    where: { email: "beatriz@example.com" },
    update: {},
    create: {
      email: "beatriz@example.com",
      passwordHash,
      name: "Beatriz Lima",
      role: UserRole.SPECIALIST,
      phone: "+55 21 99999-0008",
    },
  });

  const beatrizProfile = await prisma.specialistProfile.upsert({
    where: { userId: leisureUser.id },
    update: { verificationStatus: VerificationStatus.APPROVED, categories: "LEISURE" },
    create: {
      userId: leisureUser.id,
      bio: "Guia cultural do Rio: praias, museus, samba e experiências autênticas com segurança para visitantes e novos moradores.",
      languages: "Portuguese, English, French",
      city: "Rio de Janeiro",
      categories: "LEISURE",
      verificationStatus: VerificationStatus.APPROVED,
      ratingAvg: 4.9,
      ratingCount: 27,
    },
  });

  const services = [
    {
      specialistId: mariaProfile.id,
      title: "Agendar consulta médica particular",
      titleEn: "Book a private doctor appointment",
      description:
        "Agendo consulta em clínica bilíngue e explico o processo de atendimento no Brasil.",
      descriptionEn:
        "I book an appointment at a bilingual clinic and explain the healthcare process in Brazil.",
      categoryId: categoryIds.HEALTH,
      priceCents: 12000,
      durationMin: 30,
    },
    {
      specialistId: mariaProfile.id,
      title: "Acompanhamento à clínica (Go-with-me)",
      titleEn: "Clinic accompaniment (Go-with-me)",
      description:
        "Vou com você à consulta, traduzo e ajudo com documentação e pagamento.",
      descriptionEn:
        "I accompany you to the appointment, translate and help with paperwork and payment.",
      categoryId: categoryIds.HEALTH,
      priceCents: 28000,
      durationMin: 120,
    },
    {
      specialistId: mariaProfile.id,
      title: "Explicar plano de saúde e convênio",
      titleEn: "Explain health insurance plans",
      description:
        "Orientação sobre SUS, planos particulares e convênios internacionais no Brasil.",
      descriptionEn:
        "Guidance on public SUS, private plans and international insurance in Brazil.",
      categoryId: categoryIds.HEALTH,
      priceCents: 15000,
      durationMin: 45,
    },
    {
      specialistId: carlosProfile.id,
      title: "CPF: orientação e acompanhamento",
      titleEn: "CPF: guidance and accompaniment",
      description:
        "Te acompanho no processo de obtenção do CPF nos Correios ou Receita Federal.",
      descriptionEn:
        "I accompany you through the CPF application process at Correios or Receita Federal.",
      categoryId: categoryIds.BUREAUCRACY,
      priceCents: 18000,
      durationMin: 120,
    },
    {
      specialistId: carlosProfile.id,
      title: "Abertura de conta bancária",
      titleEn: "Open a bank account",
      description:
        "Acompanhamento presencial para abrir conta em banco com atendimento internacional.",
      descriptionEn:
        "In-person support to open an account at a bank with international service.",
      categoryId: categoryIds.BUREAUCRACY,
      priceCents: 22000,
      durationMin: 120,
    },
    {
      specialistId: carlosProfile.id,
      title: "RNM: orientação e acompanhamento PF",
      titleEn: "RNM: guidance and Federal Police accompaniment",
      description:
        "Orientação completa sobre o Registro Nacional Migratório com acompanhamento à PF.",
      descriptionEn:
        "Complete guidance on the National Migratory Registry with Federal Police accompaniment.",
      categoryId: categoryIds.BUREAUCRACY,
      priceCents: 35000,
      durationMin: 180,
    },
    {
      specialistId: carlosProfile.id,
      title: "Pacote Primeiros 30 Dias",
      titleEn: "First 30 Days onboarding pack",
      description:
        "Onboarding completo: CPF, banco, chip, primeira consulta médica e navegador de bairro por um dia.",
      descriptionEn:
        "Complete onboarding: CPF, bank, SIM, first doctor visit, and full-day neighborhood navigator.",
      categoryId: categoryIds.BUREAUCRACY,
      priceCents: 180000,
      durationMin: 480,
    },
    {
      specialistId: pedroProfile.id,
      title: "Acompanhamento no ônibus e metrô",
      titleEn: "Bus and metro accompaniment",
      description:
        "Vou com você no transporte público, explico pagamento, linhas e como pedir informações com segurança.",
      descriptionEn:
        "I ride public transit with you, explain fares, routes and how to ask for help safely.",
      categoryId: categoryIds.MOBILITY,
      priceCents: 15000,
      durationMin: 90,
    },
    {
      specialistId: pedroProfile.id,
      title: "Tour de mobilidade no seu bairro",
      titleEn: "Neighborhood mobility tour",
      description:
        "Passeio prático pelos pontos de ônibus, metrô e comércios essenciais perto de onde você mora.",
      descriptionEn:
        "Hands-on tour of bus stops, metro access and essential spots near where you live.",
      categoryId: categoryIds.MOBILITY,
      priceCents: 22000,
      durationMin: 120,
    },
    {
      specialistId: pedroProfile.id,
      title: "Ajuda com Uber, 99 e apps de corrida",
      titleEn: "Uber, 99 and ride-app setup",
      description:
        "Configuro apps, explico segurança e acompanho sua primeira corrida se quiser.",
      descriptionEn:
        "I set up ride apps, explain safety tips and can join your first trip if you want.",
      categoryId: categoryIds.MOBILITY,
      priceCents: 12000,
      durationMin: 60,
    },
    {
      specialistId: pedroProfile.id,
      title: "Orientação de segurança no dia a dia",
      titleEn: "Everyday safety orientation",
      description:
        "Roteiro seguro no bairro, apps úteis, números de emergência e como evitar golpes comuns.",
      descriptionEn:
        "Safe routes in your neighborhood, useful apps, emergency numbers and how to avoid common scams.",
      categoryId: categoryIds.SAFETY,
      priceCents: 14000,
      durationMin: 75,
    },
    {
      specialistId: juliaProfile.id,
      title: "Tour gastronômico na Zona Sul",
      titleEn: "Food tour in Zona Sul",
      description:
        "Passeio por botecos e restaurantes locais com explicação do cardápio e costumes brasileiros.",
      descriptionEn:
        "Walk through local bars and restaurants with menu explanations and Brazilian dining customs.",
      categoryId: categoryIds.FOOD,
      priceCents: 25000,
      durationMin: 150,
    },
    {
      specialistId: juliaProfile.id,
      title: "Acompanhamento na feira livre",
      titleEn: "Street market accompaniment",
      description:
        "Vou com você à feira, ajudo a comprar frutas e verduras e explico preços e vocabulário.",
      descriptionEn:
        "I join you at the street market, help buy produce and explain prices and vocabulary.",
      categoryId: categoryIds.FOOD,
      priceCents: 12000,
      durationMin: 90,
    },
    {
      specialistId: juliaProfile.id,
      title: "Buddy para restaurante (alergias e dieta)",
      titleEn: "Restaurant buddy (allergies & diet)",
      description:
        "Vou com você ao restaurante, explico restrições ao garçom e ajudo a pedir com segurança.",
      descriptionEn:
        "I join you at the restaurant, explain restrictions to staff and help you order safely.",
      categoryId: categoryIds.FOOD,
      priceCents: 18000,
      durationMin: 120,
    },
    {
      specialistId: juliaProfile.id,
      title: "Configurar iFood e Rappi",
      titleEn: "Set up iFood and Rappi",
      description:
        "Instalo apps de delivery, explico pagamento e como pedir com endereço no Brasil.",
      descriptionEn:
        "I set up delivery apps, explain payment and how to order with a Brazilian address.",
      categoryId: categoryIds.FOOD,
      priceCents: 10000,
      durationMin: 45,
    },
    {
      specialistId: rafaelProfile.id,
      title: "Orientação sobre visto de trabalho",
      titleEn: "Work visa orientation",
      description:
        "Explico tipos de visto, documentos e próximos passos para trabalhar legalmente no Brasil.",
      descriptionEn:
        "I explain visa types, documents and next steps to work legally in Brazil.",
      categoryId: categoryIds.WORK,
      priceCents: 20000,
      durationMin: 60,
    },
    {
      specialistId: rafaelProfile.id,
      title: "Revisão básica de contrato de trabalho",
      titleEn: "Basic employment contract review",
      description:
        "Leio seu contrato CLT ou PJ e explico cláusulas principais em linguagem simples (não substitui advogado).",
      descriptionEn:
        "I read your CLT or contractor agreement and explain key clauses in plain language (not legal advice).",
      categoryId: categoryIds.WORK,
      priceCents: 28000,
      durationMin: 90,
    },
    {
      specialistId: rafaelProfile.id,
      title: "Carteira de trabalho e eSocial",
      titleEn: "Work permit card and eSocial",
      description:
        "Orientação sobre registro trabalhista, CTPS digital e documentos para o empregador.",
      descriptionEn:
        "Guidance on employment registration, digital work card and employer paperwork.",
      categoryId: categoryIds.WORK,
      priceCents: 16000,
      durationMin: 60,
    },
    {
      specialistId: luciaProfile.id,
      title: "Matrícula escolar para filhos",
      titleEn: "School enrollment for children",
      description:
        "Ajudo a escolher escola, reunir documentos e acompanhar matrícula em escola pública ou particular.",
      descriptionEn:
        "I help choose a school, gather documents and accompany enrollment at public or private schools.",
      categoryId: categoryIds.EDUCATION,
      priceCents: 32000,
      durationMin: 180,
    },
    {
      specialistId: luciaProfile.id,
      title: "Curso de português para estrangeiros",
      titleEn: "Portuguese course orientation",
      description:
        "Indico escolas de idiomas, níveis e ajudo na primeira matrícula e teste de nivelamento.",
      descriptionEn:
        "I recommend language schools, levels and help with enrollment and placement tests.",
      categoryId: categoryIds.EDUCATION,
      priceCents: 14000,
      durationMin: 60,
    },
    {
      specialistId: luciaProfile.id,
      title: "Validação de diploma no Brasil",
      titleEn: "Diploma validation in Brazil",
      description:
        "Explico o processo de reconhecimento de diploma estrangeiro e documentos necessários.",
      descriptionEn:
        "I explain foreign diploma recognition process and required documents.",
      categoryId: categoryIds.EDUCATION,
      priceCents: 22000,
      durationMin: 90,
    },
    {
      specialistId: beatrizProfile.id,
      title: "Tour cultural: Cristo e Pão de Açúcar",
      titleEn: "Cultural tour: Christ & Sugarloaf",
      description:
        "Roteiro otimizado, compra de ingressos e dicas para evitar filas e vendedores agressivos.",
      descriptionEn:
        "Optimized itinerary, ticket tips and how to avoid lines and pushy vendors.",
      categoryId: categoryIds.LEISURE,
      priceCents: 30000,
      durationMin: 240,
    },
    {
      specialistId: beatrizProfile.id,
      title: "Noite na Lapa com segurança",
      titleEn: "Safe Lapa night out",
      description:
        "Acompanho em samba/autêntico, explico costumes locais e transporte de volta seguro.",
      descriptionEn:
        "I accompany you to authentic samba spots, explain local customs and safe return transport.",
      categoryId: categoryIds.LEISURE,
      priceCents: 35000,
      durationMin: 180,
    },
    {
      specialistId: beatrizProfile.id,
      title: "Guia de praias: Copacabana e Ipanema",
      titleEn: "Beach guide: Copacabana & Ipanema",
      description:
        "Onde sentar, guarda-sol, segurança e etiqueta nas praias do Rio para estrangeiros.",
      descriptionEn:
        "Where to sit, umbrellas, safety and beach etiquette for foreigners in Rio.",
      categoryId: categoryIds.LEISURE,
      priceCents: 20000,
      durationMin: 150,
    },
    {
      specialistId: mariaProfile.id,
      title: "Emergência médica: o que fazer",
      titleEn: "Medical emergency: what to do",
      description:
        "Orientação sobre SAMU (192), UPAs, hospitais e o que levar em caso de urgência.",
      descriptionEn:
        "Guidance on SAMU (192), urgent care, hospitals and what to bring in an emergency.",
      categoryId: categoryIds.HEALTH,
      priceCents: 10000,
      durationMin: 45,
    },
    {
      specialistId: carlosProfile.id,
      title: "Configurar PIX e pagamentos",
      titleEn: "Set up PIX and payments",
      description:
        "Ativo PIX no banco, explico transferências e pagamentos do dia a dia no Brasil.",
      descriptionEn:
        "I activate PIX on your bank app and explain transfers and everyday payments in Brazil.",
      categoryId: categoryIds.BUREAUCRACY,
      priceCents: 12000,
      durationMin: 60,
    },
    {
      specialistId: carlosProfile.id,
      title: "Revisão de contrato de aluguel",
      titleEn: "Rental lease review",
      description:
        "Leio contrato de locação e explico cláusulas, depósito e direitos básicos do inquilino.",
      descriptionEn:
        "I read your lease and explain clauses, deposit and basic tenant rights.",
      categoryId: categoryIds.BUREAUCRACY,
      priceCents: 24000,
      durationMin: 90,
    },
  ];

  for (const service of services) {
    const rewritten = SERVICE_TITLE_ALIASES[service.title];
    const existing = await prisma.service.findFirst({
      where: {
        specialistId: service.specialistId,
        OR: [
          { title: service.title },
          { titleEn: service.titleEn },
          ...(rewritten
            ? [{ title: rewritten.title }, { titleEn: rewritten.titleEn }]
            : []),
        ],
      },
    });
    if (!existing) {
      await prisma.service.create({ data: service });
    }
  }

  const playbooks = [
    {
      slug: "book-doctor-rio",
      title: "Como marcar médico particular no Rio",
      titleEn: "How to book a private doctor in Rio",
      summary: "Guia passo a passo para agendar consulta médica como estrangeiro.",
      summaryEn: "Step-by-step guide to book a medical appointment as a foreigner.",
      categoryId: categoryIds.HEALTH,
      estMinutes: 45,
      steps: JSON.stringify([
        "Tenha CPF ou passaporte em mãos",
        "Escolha entre SUS (gratuito) ou particular",
        "Pesquise clínicas com atendimento em inglês",
        "Ligue ou use app de agendamento",
        "Leve documentos e comprovante de endereço",
        "Chegue 15 min antes com forma de pagamento",
        "Peça receita e laudo traduzidos se necessário",
      ]),
      stepsEn: JSON.stringify([
        "Have your CPF or passport ready",
        "Choose between public SUS (free) or private",
        "Search for clinics with English-speaking staff",
        "Call or use a booking app",
        "Bring documents and proof of address",
        "Arrive 15 min early with payment method",
        "Request translated prescription if needed",
      ]),
      content: `# Marcar médico no Rio de Janeiro\n\nComo estrangeiro, você pode usar o SUS (gratuito, mas com filas) ou clínicas particulares (mais rápido, pago). Clínicas na Zona Sul costumam ter atendimento bilíngue.\n\n## Documentos necessários\n- Passaporte ou RG\n- CPF (recomendado)\n- Comprovante de endereço\n- Cartão do convênio (se tiver)\n\n## Dica\nSe não fala português, contrate um assistente GringoTell para ir junto.`,
      contentEn: `# Booking a doctor in Rio de Janeiro\n\nAs a foreigner, you can use public SUS (free but with queues) or private clinics (faster, paid). Clinics in Zona Sul often have bilingual staff.\n\n## Required documents\n- Passport or ID\n- CPF (recommended)\n- Proof of address\n- Insurance card (if applicable)\n\n## Tip\nIf you don't speak Portuguese, hire a GringoTell assistant to go with you.`,
    },
    {
      slug: "get-cpf-brazil",
      title: "Como tirar CPF no Brasil",
      titleEn: "How to get a CPF in Brazil",
      summary: "O CPF é essencial para abrir conta, alugar e usar serviços no Brasil.",
      summaryEn: "CPF is essential to open bank accounts, rent and use services in Brazil.",
      categoryId: categoryIds.BUREAUCRACY,
      estMinutes: 60,
      steps: JSON.stringify([
        "Acesse o site da Receita Federal ou vá aos Correios",
        "Preencha o formulário com dados do passaporte",
        "Agende atendimento (se necessário)",
        "Leve passaporte original",
        "Receba o número do CPF na hora ou por correio",
        "Cadastre o CPF no banco e apps essenciais",
      ]),
      stepsEn: JSON.stringify([
        "Visit Receita Federal website or go to Correios",
        "Fill the form with passport details",
        "Schedule appointment (if required)",
        "Bring original passport",
        "Receive CPF number immediately or by mail",
        "Register CPF at bank and essential apps",
      ]),
      content: `# CPF para estrangeiros\n\nO CPF (Cadastro de Pessoa Física) é o documento fiscal brasileiro. Sem ele, você não consegue abrir conta bancária, assinar contrato de aluguel ou comprar chip.\n\n## Onde fazer\n- Correios (mais fácil para turistas)\n- Receita Federal\n- Bancos (com convênio)\n\n## É gratuito\nO CPF é gratuito. Desconfie de quem cobra para "tirar CPF".`,
      contentEn: `# CPF for foreigners\n\nCPF is Brazil's tax ID number. Without it, you cannot open a bank account, sign a lease or buy a SIM card.\n\n## Where to apply\n- Correios (easiest for tourists)\n- Receita Federal\n- Banks (with agreement)\n\n## It's free\nCPF is free. Beware of anyone charging to "get your CPF".`,
    },
    {
      slug: "open-bank-account",
      title: "Como abrir conta bancária",
      titleEn: "How to open a bank account",
      summary: "Passo a passo para abrir conta como estrangeiro no Rio.",
      summaryEn: "Step-by-step to open a bank account as a foreigner in Rio.",
      categoryId: categoryIds.BUREAUCRACY,
      estMinutes: 90,
      steps: JSON.stringify([
        "Tenha CPF em mãos",
        "Escolha banco com atendimento internacional (Itaú, Bradesco, Nubank)",
        "Agende visita à agência",
        "Leve passaporte, CPF e comprovante de endereço",
        "Preencha formulários com ajuda do gerente",
        "Ative app e configure PIX",
      ]),
      stepsEn: JSON.stringify([
        "Have your CPF ready",
        "Choose a bank with international service (Itaú, Bradesco, Nubank)",
        "Schedule a branch visit",
        "Bring passport, CPF and proof of address",
        "Fill forms with manager assistance",
        "Activate app and set up PIX",
      ]),
      content: `# Conta bancária para estrangeiros\n\nBancos digitais como Nubank aceitam estrangeiros com CPF. Bancos tradicionais podem exigir RNM ou visto de residência.\n\n## Documentos\n- Passaporte\n- CPF\n- Comprovante de residência no Brasil\n- RNM (alguns bancos)`,
      contentEn: `# Bank account for foreigners\n\nDigital banks like Nubank accept foreigners with CPF. Traditional banks may require RNM or residence visa.\n\n## Documents\n- Passport\n- CPF\n- Proof of residence in Brazil\n- RNM (some banks)`,
    },
    {
      slug: "health-insurance-brazil",
      title: "Entender saúde no Brasil",
      titleEn: "Understanding healthcare in Brazil",
      summary: "SUS, planos particulares e convênios internacionais explicados.",
      summaryEn: "SUS, private plans and international insurance explained.",
      categoryId: categoryIds.HEALTH,
      estMinutes: 30,
      steps: JSON.stringify([
        "Entenda a diferença entre SUS e particular",
        "Verifique se seu seguro internacional cobre o Brasil",
        "Pesquise hospitais credenciados",
        "Saiba o número de emergência: 192 (SAMU)",
        "Guarde contato de clínica bilíngue próxima",
      ]),
      stepsEn: JSON.stringify([
        "Understand the difference between SUS and private",
        "Check if your international insurance covers Brazil",
        "Research accredited hospitals",
        "Know emergency number: 192 (SAMU)",
        "Save contact of nearby bilingual clinic",
      ]),
      content: `# Sistema de saúde brasileiro\n\nO Brasil tem sistema público universal (SUS) e sistema privado. Emergências: ligue 192.\n\n## Convênio internacional\nMuitos seguros de viagem cobrem atendimento de emergência. Para rotina, considere plano local.`,
      contentEn: `# Brazilian healthcare system\n\nBrazil has universal public healthcare (SUS) and private system. Emergencies: call 192.\n\n## International insurance\nMany travel insurance policies cover emergencies. For routine care, consider a local plan.`,
    },
    {
      slug: "rnm-federal-police",
      title: "Registro Nacional Migratório (RNM)",
      titleEn: "National Migratory Registry (RNM)",
      summary: "Como registrar seu visto na Polícia Federal.",
      summaryEn: "How to register your visa with the Federal Police.",
      categoryId: categoryIds.BUREAUCRACY,
      estMinutes: 120,
      steps: JSON.stringify([
        "Acesse o site da Polícia Federal",
        "Preencha o formulário de RNM",
        "Agende atendimento na superintendência",
        "Separe documentos: passaporte, visto, CPF, comprovante de endereço",
        "Compareça no dia agendado com taxa paga",
        "Retire o CRNM (carteira de registro)",
      ]),
      stepsEn: JSON.stringify([
        "Access the Federal Police website",
        "Fill the RNM form",
        "Schedule appointment at the local office",
        "Gather documents: passport, visa, CPF, proof of address",
        "Attend on scheduled date with fee paid",
        "Collect your CRNM (registration card)",
      ]),
      content: `# RNM na Polícia Federal\n\nTodo estrangeiro com visto de residência deve registrar-se em até 90 dias após a chegada.\n\n## Taxa\nTaxa GRU deve ser paga antes do agendamento. Valor atualizado no site da PF.`,
      contentEn: `# RNM at Federal Police\n\nEvery foreigner with a residence visa must register within 90 days of arrival.\n\n## Fee\nGRU fee must be paid before scheduling. Current amount on PF website.`,
    },
    {
      slug: "restaurants-dietary-rio",
      title: "Restaurantes com restrições alimentares",
      titleEn: "Restaurants with dietary restrictions",
      summary: "Como comer seguro no Rio com alergias ou dieta especial.",
      summaryEn: "How to eat safely in Rio with allergies or special diets.",
      categoryId: categoryIds.HEALTH,
      estMinutes: 20,
      steps: JSON.stringify([
        "Aprenda frases-chave em português sobre sua alergia",
        "Pesquise restaurantes com cardápio em inglês",
        "Use apps como iFood com filtros",
        "Peça confirmação do garçom por escrito se possível",
        "Tenha medicamento de emergência (epi-pen) sempre",
      ]),
      stepsEn: JSON.stringify([
        "Learn key Portuguese phrases about your allergy",
        "Search restaurants with English menus",
        "Use apps like iFood with filters",
        "Ask waiter to confirm in writing if possible",
        "Always carry emergency medication (epi-pen)",
      ]),
      content: `# Alimentação segura no Rio\n\nRestaurantes na Zona Sul geralmente têm staff com inglês básico. Para alergias graves, contrate um food buddy GringoTell.`,
      contentEn: `# Safe dining in Rio\n\nRestaurants in Zona Sul usually have staff with basic English. For severe allergies, hire a GringoTell food buddy.`,
    },
    {
      slug: "como-pegar-onibus",
      title: "Como pegar um ônibus no Rio",
      titleEn: "How to catch a bus in Rio",
      summary:
        "Do ponto ao pagamento: como usar o ônibus urbano no Rio de Janeiro.",
      summaryEn:
        "From the bus stop to payment: how to use city buses in Rio de Janeiro.",
      categoryId: categoryIds.MOBILITY,
      estMinutes: 30,
      steps: JSON.stringify([
        "Vá até um ponto de ônibus sinalizado",
        "Confira o número e o letreiro do ônibus",
        "Dê sinal claro com a mão quando o ônibus se aproximar",
        "Entre pela porta dianteira",
        "Pague a passagem (dinheiro, bilhete ou cartão, conforme o ônibus)",
        "Peça ao motorista ou cobrador para avisar sua parada, se necessário",
      ]),
      stepsEn: JSON.stringify([
        "Go to a marked bus stop",
        "Check the bus number and destination sign",
        "Clearly signal with your hand as the bus approaches",
        "Board through the front door",
        "Pay the fare (cash, ticket or card, depending on the bus)",
        "Ask the driver or fare collector to call your stop if needed",
      ]),
      content: `# Ônibus no Rio\n\nO sistema de ônibus é amplo e barato, mas pode confundir quem não fala português. Apps como Moovit e Google Maps ajudam a achar linhas.\n\n## Pagamento\n- Alguns ônibus aceitam só dinheiro\n- Outros aceitam Bilhete Único ou cartão de débito\n- Tenha troco pequeno em mãos\n\n## Dica\nNos horários de pico, ônibus lotam. Se estiver com pressa, considere metrô ou app de transporte.`,
      contentEn: `# Buses in Rio\n\nThe bus system is wide and affordable but confusing if you don't speak Portuguese. Apps like Moovit and Google Maps help find routes.\n\n## Payment\n- Some buses accept cash only\n- Others accept Bilhete Único or debit card\n- Keep small change ready\n\n## Tip\nAt rush hour buses get crowded. If you're in a hurry, consider the metro or a ride app.`,
    },
    {
      slug: "metro-rio",
      title: "Como usar o metrô do Rio",
      titleEn: "How to use Rio's metro",
      summary: "Linhas, Bilhete Único e dicas para turistas e recém-chegados.",
      summaryEn: "Lines, Bilhete Único and tips for newcomers and tourists.",
      categoryId: categoryIds.MOBILITY,
      estMinutes: 25,
      steps: JSON.stringify([
        "Compre ou recarregue o Bilhete Único na estação",
        "Siga a sinalização da linha desejada",
        "Passe na catraca com o bilhete",
        "Aguarde o trem e confira o destino no painel",
        "Desça na estação correta e siga a saída indicada",
      ]),
      stepsEn: JSON.stringify([
        "Buy or top up Bilhete Único at the station",
        "Follow signs for your line",
        "Tap through the turnstile",
        "Wait for the train and check the destination board",
        "Exit at the right station and follow exit signs",
      ]),
      content: `# Metrô Rio\n\nO metrô conecta Zona Sul, Centro e parte da Zona Norte. É a forma mais previsível de se locomover em horário de pico.\n\n## Bilhete Único\nCartão recarregável usado no metrô, ônibus e VLT em áreas integradas.`,
      contentEn: `# Metro Rio\n\nThe metro connects Zona Sul, downtown and parts of the North Zone. It's the most predictable option at rush hour.\n\n## Bilhete Único\nReloadable card used on metro, buses and VLT in integrated areas.`,
    },
    {
      slug: "uber-99-rio",
      title: "Uber, 99 e apps de transporte",
      titleEn: "Uber, 99 and ride apps",
      summary: "Como pedir corrida com segurança e evitar golpes comuns.",
      summaryEn: "How to request rides safely and avoid common scams.",
      categoryId: categoryIds.MOBILITY,
      estMinutes: 20,
      steps: JSON.stringify([
        "Baixe Uber e/ou 99 com cartão internacional ou PIX",
        "Confirme placa, modelo e nome do motorista antes de entrar",
        "Compartilhe a viagem com alguém de confiança",
        "Sente-se no banco de trás",
        "Avalie o motorista após a corrida",
      ]),
      stepsEn: JSON.stringify([
        "Install Uber and/or 99 with international card or PIX",
        "Confirm plate, car model and driver name before entering",
        "Share trip status with someone you trust",
        "Sit in the back seat",
        "Rate the driver after the ride",
      ]),
      content: `# Apps de corrida no Rio\n\nUber e 99 funcionam bem na maior parte da cidade. Evite carros não identificados oferecendo corrida na saída do aeroporto.\n\n## Segurança\nSempre confira o motorista no app antes de embarcar.`,
      contentEn: `# Ride apps in Rio\n\nUber and 99 work well across most of the city. Avoid unmarked cars offering rides outside the airport.\n\n## Safety\nAlways verify the driver in the app before getting in.`,
    },
    {
      slug: "chip-celular-brasil",
      title: "Como comprar chip de celular",
      titleEn: "How to buy a SIM card",
      summary: "Pré-pago, CPF e melhores operadoras para estrangeiros no Rio.",
      summaryEn: "Prepaid plans, CPF and best carriers for foreigners in Rio.",
      categoryId: categoryIds.BUREAUCRACY,
      estMinutes: 35,
      steps: JSON.stringify([
        "Tenha passaporte e CPF (recomendado)",
        "Escolha operadora: Vivo, Claro, TIM ou Oi",
        "Vá a uma loja oficial ou quiosque credenciado",
        "Peça chip pré-pago e plano de dados",
        "Ative o chip e configure o APN se necessário",
      ]),
      stepsEn: JSON.stringify([
        "Have passport and CPF (recommended)",
        "Choose a carrier: Vivo, Claro, TIM or Oi",
        "Visit an official store or authorized kiosk",
        "Ask for a prepaid SIM and data plan",
        "Activate the SIM and configure APN if needed",
      ]),
      content: `# Chip no Brasil\n\nSem CPF algumas lojas recusam venda. Shopping centers na Zona Sul costumam atender turistas.\n\n## Dica\nWi-Fi de cafés ajuda enquanto você resolve o chip.`,
      contentEn: `# SIM card in Brazil\n\nWithout CPF some stores may refuse sale. Malls in Zona Sul often serve tourists.\n\n## Tip\nCafé Wi-Fi helps while you sort out your SIM.`,
    },
    {
      slug: "alugar-apartamento-rio",
      title: "Como alugar apartamento no Rio",
      titleEn: "How to rent an apartment in Rio",
      summary: "Documentos, fiador, contrato e bairros recomendados para estrangeiros.",
      summaryEn: "Documents, guarantor, lease and neighborhoods for foreigners.",
      categoryId: categoryIds.BUREAUCRACY,
      estMinutes: 45,
      steps: JSON.stringify([
        "Defina bairro e orçamento (ex: Ipanema, Copacabana, Botafogo)",
        "Separe CPF, RNM, comprovante de renda e passaporte",
        "Pesquise imobiliárias com atendimento em inglês",
        "Visite o imóvel e leia o contrato com calma",
        "Registre o contrato e transfira contas (luz, gás, internet)",
      ]),
      stepsEn: JSON.stringify([
        "Set neighborhood and budget (e.g. Ipanema, Copacabana, Botafogo)",
        "Gather CPF, RNM, proof of income and passport",
        "Search agencies with English support",
        "Visit the property and read the lease carefully",
        "Register the contract and transfer utilities",
      ]),
      content: `# Aluguel para estrangeiros\n\nMuitos proprietários pedem fiador brasileiro ou seguro-fiança. Sem isso, o depósito caução costuma ser maior.\n\n## Bairros\nZona Sul é mais cara, mas tem melhor infraestrutura para recém-chegados.`,
      contentEn: `# Renting as a foreigner\n\nMany landlords require a Brazilian guarantor or rental insurance. Without one, expect a larger security deposit.\n\n## Areas\nZona Sul is pricier but has better infrastructure for newcomers.`,
    },
    {
      slug: "feira-e-supermercado",
      title: "Feira livre e supermercado",
      titleEn: "Street markets and supermarkets",
      summary: "Onde comprar frutas, verduras e comida do dia a dia no Rio.",
      summaryEn: "Where to buy produce and everyday food in Rio.",
      categoryId: categoryIds.FOOD,
      estMinutes: 20,
      steps: JSON.stringify([
        "Pergunte aos vizinhos qual feira é da sua rua e o dia",
        "Leve sacola e dinheiro em notas pequenas",
        "Compare preços entre barracas de frutas e verduras",
        "Peça para provar frutas exóticas se tiver dúvida",
        "Para itens industrializados, use supermercados como Zona Sul ou Prezunic",
      ]),
      stepsEn: JSON.stringify([
        "Ask neighbors which street market serves your area and on which day",
        "Bring a bag and small bills",
        "Compare prices between fruit and vegetable stalls",
        "Ask to taste exotic fruits if unsure",
        "For packaged goods, use supermarkets like Zona Sul or Prezunic",
      ]),
      content: `# Compras no dia a dia\n\nFeiras livres têm frutas frescas e preços melhores que muitos mercados para hortifruti.\n\n## Vocabulário útil\n- Maçã, banana, tomate, alface\n- Quanto custa? / Pode pesar?`,
      contentEn: `# Everyday shopping\n\nStreet markets have fresh produce and often better prices than supermarkets for fruits and vegetables.\n\n## Useful words\n- Apple, banana, tomato, lettuce\n- How much? / Can you weigh it?`,
    },
    {
      slug: "ifood-delivery-rio",
      title: "Como pedir comida pelo iFood",
      titleEn: "How to order food on iFood",
      summary: "Apps de delivery, pagamento e endereço no Rio.",
      summaryEn: "Delivery apps, payment and addressing in Rio.",
      categoryId: categoryIds.FOOD,
      estMinutes: 15,
      steps: JSON.stringify([
        "Baixe iFood ou Rappi e crie conta",
        "Cadastre endereço com CEP e complemento",
        "Escolha restaurante e itens (atenção a taxas)",
        "Pague com PIX, cartão ou vale",
        "Acompanhe entrega e confira pedido na porta",
      ]),
      stepsEn: JSON.stringify([
        "Download iFood or Rappi and create account",
        "Add address with postal code and details",
        "Pick restaurant and items (watch fees)",
        "Pay with PIX, card or voucher",
        "Track delivery and check order at the door",
      ]),
      content: `# Delivery no Rio\n\niFood é o app mais usado. Restaurantes na Zona Sul costumam entregar rápido.\n\n## Gorjeta\nOpcional no app; não é obrigatória como nos EUA.`,
      contentEn: `# Delivery in Rio\n\niFood is the most popular app. Zona Sul restaurants usually deliver quickly.\n\n## Tipping\nOptional in the app; not required like in the US.`,
    },
    {
      slug: "churrascaria-guia",
      title: "Guia de churrascaria",
      titleEn: "Churrascaria guide",
      summary: "Como funciona rodízio, couvert e etiqueta na churrascaria.",
      summaryEn: "How rodízio, couvert and churrascaria etiquette work.",
      categoryId: categoryIds.FOOD,
      estMinutes: 20,
      steps: JSON.stringify([
        "Reserve ou chegue cedo nos fins de semana",
        "Entenda rodízio vs à la carte",
        "Use o cartão verde/vermelho para controlar carnes",
        "Pergunte sobre couvert e taxa de serviço",
        "Experimente buffet de saladas e sobremesas",
      ]),
      stepsEn: JSON.stringify([
        "Reserve or arrive early on weekends",
        "Understand rodízio vs à la carte",
        "Use the green/red card to control meat servings",
        "Ask about couvert and service charge",
        "Try the salad bar and desserts",
      ]),
      content: `# Churrascaria brasileira\n\nExperiência clássica do Rio. Preços variam muito; confira se bebidas estão inclusas.`,
      contentEn: `# Brazilian churrascaria\n\nClassic Rio experience. Prices vary widely; check if drinks are included.`,
    },
    {
      slug: "carteira-trabalho",
      title: "Carteira de trabalho no Brasil",
      titleEn: "Work card in Brazil",
      summary: "CTPS digital, registro e direitos básicos do trabalhador.",
      summaryEn: "Digital work card, registration and basic worker rights.",
      categoryId: categoryIds.WORK,
      estMinutes: 40,
      steps: JSON.stringify([
        "Confirme seu tipo de vínculo (CLT, PJ, estágio)",
        "Peça ao empregador registro na CTPS digital",
        "Verifique dados no app Carteira de Trabalho",
        "Guarde holerites e contratos",
        "Conheça férias, 13º e FGTS básicos",
      ]),
      stepsEn: JSON.stringify([
        "Confirm your employment type (CLT, contractor, intern)",
        "Ask employer to register on digital work card",
        "Verify data in the Carteira de Trabalho app",
        "Keep pay slips and contracts",
        "Learn basics of vacation, 13th salary and FGTS",
      ]),
      content: `# Trabalho formal\n\nCLT é o regime mais comum. Estrangeiros precisam de visto compatível com a função.`,
      contentEn: `# Formal employment\n\nCLT is the most common regime. Foreigners need a visa compatible with the role.`,
    },
    {
      slug: "trabalho-remoto-brasil",
      title: "Trabalho remoto para empresa estrangeira",
      titleEn: "Remote work for a foreign company",
      summary: "PJ, impostos e residência fiscal — visão geral.",
      summaryEn: "Contractor setup, taxes and tax residency — overview.",
      categoryId: categoryIds.WORK,
      estMinutes: 35,
      steps: JSON.stringify([
        "Defina se será PJ ou colaborador local",
        "Consulte contador sobre residência fiscal",
        "Abra CNPJ se necessário (com CPF)",
        "Configure recebimento em moeda estrangeira",
        "Mantenha contratos e notas fiscais organizados",
      ]),
      stepsEn: JSON.stringify([
        "Decide contractor vs local employee setup",
        "Consult an accountant about tax residency",
        "Open CNPJ if needed (requires CPF)",
        "Set up foreign currency receipts",
        "Keep contracts and invoices organized",
      ]),
      content: `# Remote work\n\nMuitos nômades digitais usam PJ. Regras fiscais são complexas — contador é essencial.`,
      contentEn: `# Remote work\n\nMany digital nomads use PJ structure. Tax rules are complex — an accountant is essential.`,
    },
    {
      slug: "matricula-escolar-filhos",
      title: "Matricular filhos na escola",
      titleEn: "Enroll children in school",
      summary: "Documentos, prazos e diferença entre escola pública e particular.",
      summaryEn: "Documents, deadlines and public vs private schools.",
      categoryId: categoryIds.EDUCATION,
      estMinutes: 50,
      steps: JSON.stringify([
        "Reúna passaporte, CPF e comprovante de endereço das crianças",
        "Defina público vs particular e bairro",
        "Visite escolas e pergunte sobre suporte a estrangeiros",
        "Faça matrícula dentro do prazo da rede",
        "Prepare adaptação linguística (português)",
      ]),
      stepsEn: JSON.stringify([
        "Gather children's passport, CPF and proof of address",
        "Choose public vs private and neighborhood",
        "Visit schools and ask about support for foreigners",
        "Enroll within the network's deadline",
        "Plan language adaptation (Portuguese)",
      ]),
      content: `# Escolas no Rio\n\nEscolas internacionais existem mas são caras. Muitas particulares bilíngues ficam na Zona Sul.`,
      contentEn: `# Schools in Rio\n\nInternational schools exist but are expensive. Many bilingual private schools are in Zona Sul.`,
    },
    {
      slug: "curso-portugues-rio",
      title: "Onde fazer curso de português",
      titleEn: "Where to take Portuguese classes",
      summary: "Escolas, preços e dicas para aprender português no Rio.",
      summaryEn: "Schools, prices and tips to learn Portuguese in Rio.",
      categoryId: categoryIds.EDUCATION,
      estMinutes: 25,
      steps: JSON.stringify([
        "Defina objetivo (conversação, negócios, CELPE-Bras)",
        "Pesquise escolas na Zona Sul e online",
        "Faça aula experimental",
        "Combine com intercâmbio social (eventos, esportes)",
        "Pratique diariamente mesmo 15 minutos",
      ]),
      stepsEn: JSON.stringify([
        "Define your goal (conversation, business, CELPE-Bras)",
        "Research schools in Zona Sul and online",
        "Take a trial lesson",
        "Combine with social practice (events, sports)",
        "Practice daily even 15 minutes",
      ]),
      content: `# Aprender português\n\nCariocas ajudam quando você tenta falar. Apps como Duolingo complementam aulas presenciais.`,
      contentEn: `# Learning Portuguese\n\nCariocas appreciate when you try to speak. Apps like Duolingo complement in-person classes.`,
    },
    {
      slug: "praias-rio-guia",
      title: "Guia de praias do Rio",
      titleEn: "Rio beaches guide",
      summary: "Copacabana, Ipanema, Leblon — regras, segurança e estrutura.",
      summaryEn: "Copacabana, Ipanema, Leblon — rules, safety and amenities.",
      categoryId: categoryIds.LEISURE,
      estMinutes: 25,
      steps: JSON.stringify([
        "Leve protetor solar e garrafa d'água",
        "Alugue guarda-sol com cadeira em quiosque oficial",
        "Não leve objetos de valor à praia",
        "Nade apenas onde há bandeira verde",
        "Use chuveiro e cuidado com pertences ao nadar",
      ]),
      stepsEn: JSON.stringify([
        "Bring sunscreen and water bottle",
        "Rent umbrella and chair from official kiosk",
        "Don't bring valuables to the beach",
        "Swim only where green flag is displayed",
        "Use showers and watch belongings when swimming",
      ]),
      content: `# Praias cariocas\n\nPosto 9 (Ipanema) é popular entre expatriados. Evite praia vazia à noite.`,
      contentEn: `# Carioca beaches\n\nPosto 9 (Ipanema) is popular among expats. Avoid empty beaches at night.`,
    },
    {
      slug: "pix-pagamentos",
      title: "Como usar PIX",
      titleEn: "How to use PIX",
      summary: "Transferências instantâneas, chaves PIX e pagamentos no dia a dia.",
      summaryEn: "Instant transfers, PIX keys and everyday payments.",
      categoryId: categoryIds.BUREAUCRACY,
      estMinutes: 20,
      steps: JSON.stringify([
        "Ative PIX no app do seu banco",
        "Cadastre chave (CPF, e-mail ou telefone)",
        "Teste transferência de valor baixo",
        "Aprenda a pagar QR Code em lojas",
        "Desconfie de PIX para desconhecidos (golpes)",
      ]),
      stepsEn: JSON.stringify([
        "Enable PIX in your bank app",
        "Register a key (CPF, email or phone)",
        "Test a small transfer",
        "Learn to pay via QR Code in stores",
        "Beware PIX to strangers (scams)",
      ]),
      content: `# PIX no Brasil\n\nPIX substitui quase todo transferência bancária. É gratuito para pessoa física na maioria dos bancos.`,
      contentEn: `# PIX in Brazil\n\nPIX replaces most bank transfers. Usually free for individuals at most banks.`,
    },
    {
      slug: "golpes-comuns-rio",
      title: "Golpes comuns no Rio",
      titleEn: "Common scams in Rio",
      summary: "Como reconhecer e evitar os golpes mais frequentes contra turistas.",
      summaryEn: "How to recognize and avoid the most common tourist scams.",
      categoryId: categoryIds.SAFETY,
      estMinutes: 20,
      steps: JSON.stringify([
        "Desconfie de 'presentes' ou pulseiras grátis na rua",
        "Não entregue celular para 'foto' a estranhos",
        "Use apps oficiais de táxi/uber — evite carro parado",
        "Cambista informal: só casas de câmbio autorizadas",
        "Mantenha mochila à frente em pontos turísticos",
      ]),
      stepsEn: JSON.stringify([
        "Beware of 'free' gifts or bracelets on the street",
        "Don't hand your phone for 'photos' to strangers",
        "Use official ride apps — avoid random cars",
        "Street money changers: use licensed exchange only",
        "Keep backpack in front at tourist spots",
      ]),
      content: `# Segurança\n\nRio é maravilhoso com atenção básica. Evite ostentar eletrônicos caros à noite.`,
      contentEn: `# Safety\n\nRio is wonderful with basic awareness. Avoid flashing expensive electronics at night.`,
    },
    {
      slug: "numeros-emergencia",
      title: "Números de emergência no Brasil",
      titleEn: "Emergency numbers in Brazil",
      summary: "SAMU, bombeiros, polícia e quando ligar para cada um.",
      summaryEn:
        "What to do in a medical emergency and which numbers to call: SAMU 192, police 190 and fire 193.",
      categoryId: categoryIds.SAFETY,
      estMinutes: 10,
      steps: JSON.stringify([
        "190 — Polícia Militar (crime em andamento)",
        "192 — SAMU (emergência médica)",
        "193 — Bombeiros (incêndio, resgate)",
        "Salve endereço completo no celular",
        "Tenha contato de consulado do seu país",
      ]),
      stepsEn: JSON.stringify([
        "190 — Military Police (crime in progress)",
        "192 — SAMU (medical emergency)",
        "193 — Fire department (fire, rescue)",
        "Save full address on your phone",
        "Keep your consulate contact handy",
      ]),
      content: `# Emergências\n\nEm português, diga localização exata e tipo de emergência. Apps como 190 RJ existem em alguns estados.`,
      contentEn: `# Emergencies\n\nIn Portuguese, state exact location and emergency type. Some states have apps like 190 RJ.`,
    },
  ];

  for (const playbook of playbooks) {
    await prisma.playbook.upsert({
      where: { slug: playbook.slug },
      update: playbook,
      create: playbook,
    });
  }

  const pendingUser = await prisma.user.upsert({
    where: { email: "ana@example.com" },
    update: {},
    create: {
      email: "ana@example.com",
      passwordHash,
      name: "Ana Costa",
      role: UserRole.SPECIALIST,
      phone: "+55 21 99999-0003",
    },
  });

  await prisma.specialistProfile.upsert({
    where: { userId: pendingUser.id },
    update: {
      idDocumentUrl: null,
      videoIntroUrl: DEMO_VERIFICATION.videoIntroUrl,
    },
    create: {
      userId: pendingUser.id,
      bio: "Especialista em mobilidade urbana no Rio. Ajudo com transporte público, Uber e rotas seguras.",
      languages: "Portuguese, English",
      city: "Rio de Janeiro",
      categories: "MOBILITY",
      verificationStatus: VerificationStatus.PENDING,
      videoIntroUrl: DEMO_VERIFICATION.videoIntroUrl,
    },
  });

  const firstService = await prisma.service.findFirst({
    where: { specialistId: mariaProfile.id },
  });

  if (firstService) {
    const existingBooking = await prisma.booking.findFirst({
      where: { clientId: foreigner.id },
    });

    await prisma.booking.updateMany({
      where: {
        clientId: foreigner.id,
        stripeSessionId: null,
        stripePaymentIntentId: null,
      },
      data: { isDemo: true },
    });

    if (!existingBooking) {
      const scheduledAt = new Date();
      scheduledAt.setDate(scheduledAt.getDate() + 3);

      await prisma.booking.create({
        data: {
          clientId: foreigner.id,
          specialistId: mariaProfile.id,
          serviceId: firstService.id,
          scheduledAt,
          status: "CONFIRMED",
          paymentStatus: "PAID",
          isDemo: true,
          requestSentAt: new Date(),
          totalCents: firstService.priceCents,
          platformFeeCents: Math.round(firstService.priceCents * 0.2),
        },
      });

      const completedAt = new Date();
      completedAt.setDate(completedAt.getDate() - 7);

      await prisma.booking.create({
        data: {
          clientId: foreigner.id,
          specialistId: carlosProfile.id,
          serviceId: (
            await prisma.service.findFirst({
              where: { specialistId: carlosProfile.id },
            })
          )!.id,
          scheduledAt: completedAt,
          status: "COMPLETED",
          paymentStatus: "PAID",
          isDemo: true,
          requestSentAt: new Date(),
          totalCents: 18000,
          platformFeeCents: 3600,
          disputeStatus: DisputeStatus.OPEN,
          disputeNotes: "Cliente relatou que o especialista chegou 30 min atrasado.",
        },
      });
    }
  }

  console.log("Seed completed:");
  console.log(`  Admin: ${admin.email}`);
  console.log(`  Foreigner: ${foreigner.email}`);
  console.log(`  Specialists (approved):`);
  console.log(`    maria@example.com — Saúde`);
  console.log(`    carlos@example.com — Burocracia`);
  console.log(`    pedro@example.com — Mobilidade / Segurança`);
  console.log(`    julia@example.com — Gastronomia`);
  console.log(`    rafael@example.com — Trabalho`);
  console.log(`    lucia@example.com — Educação`);
  console.log(`    beatriz@example.com — Cultura e lazer`);
  console.log(`  Specialist (pending): ana@example.com — Mobilidade`);
  await prisma.user.updateMany({
    where: {
      email: {
        in: [
          "admin@gringotell.com",
          "john@example.com",
          "maria@example.com",
          "carlos@example.com",
          "ana@example.com",
          "pedro@example.com",
          "julia@example.com",
          "rafael@example.com",
          "lucia@example.com",
          "beatriz@example.com",
        ],
      },
    },
    data: { isDemo: true, canCheckoutTest: true },
  });

  console.log("Seed completed:");
  console.log("  Demo accounts marked isDemo. Passwords are not printed.");
  console.log(`  Categories: ${CATEGORY_SEEDS.length} | Run /playbooks and /services to browse`);
  await runCatalog();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
