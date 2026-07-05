import { PrismaClient, DisputeStatus, ServiceCategory, UserRole, VerificationStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("password123", 12);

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

  const services = [
    {
      specialistId: mariaProfile.id,
      title: "Agendar consulta médica particular",
      titleEn: "Book a private doctor appointment",
      description:
        "Agendo consulta em clínica bilíngue e explico o processo de atendimento no Brasil.",
      descriptionEn:
        "I book an appointment at a bilingual clinic and explain the healthcare process in Brazil.",
      category: ServiceCategory.HEALTH,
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
      category: ServiceCategory.HEALTH,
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
      category: ServiceCategory.HEALTH,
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
      category: ServiceCategory.BUREAUCRACY,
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
      category: ServiceCategory.BUREAUCRACY,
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
      category: ServiceCategory.BUREAUCRACY,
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
      category: ServiceCategory.BUREAUCRACY,
      priceCents: 180000,
      durationMin: 480,
    },
  ];

  for (const service of services) {
    const existing = await prisma.service.findFirst({
      where: { specialistId: service.specialistId, title: service.title },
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
      category: ServiceCategory.HEALTH,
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
      category: ServiceCategory.BUREAUCRACY,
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
      category: ServiceCategory.BUREAUCRACY,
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
      category: ServiceCategory.HEALTH,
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
      category: ServiceCategory.BUREAUCRACY,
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
      category: ServiceCategory.HEALTH,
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
      idDocumentUrl: "https://example.com/docs/ana-rg.pdf",
      videoIntroUrl: "https://example.com/videos/ana-intro-en.mp4",
    },
    create: {
      userId: pendingUser.id,
      bio: "Especialista em mobilidade urbana no Rio. Ajudo com transporte público, Uber e rotas seguras.",
      languages: "Portuguese, English",
      city: "Rio de Janeiro",
      categories: "MOBILITY",
      verificationStatus: VerificationStatus.PENDING,
      idDocumentUrl: "https://example.com/docs/ana-rg.pdf",
      videoIntroUrl: "https://example.com/videos/ana-intro-en.mp4",
    },
  });

  const firstService = await prisma.service.findFirst({
    where: { specialistId: mariaProfile.id },
  });

  if (firstService) {
    const existingBooking = await prisma.booking.findFirst({
      where: { clientId: foreigner.id },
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
  console.log(`  Specialists: ${specialistUser.email}, ${specialist2User.email}`);
  console.log(`  Password for all: password123`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
