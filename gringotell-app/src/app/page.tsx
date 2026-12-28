import Image from "next/image";
import Link from "next/link";
import { CheckItem } from "@/components/CheckItem";
import { HowItWorks } from "@/components/home/HowItWorks";
import { JourneyPanel } from "@/components/home/JourneyPanel";
import { LogoJourney } from "@/components/home/LogoJourney";
import { ProblemStory } from "@/components/home/ProblemStory";
import { PackageCards } from "@/components/PackageCards";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Reveal } from "@/components/Reveal";
import { SceneMedia } from "@/components/SceneMedia";
import { PageRoute } from "@/components/route/PageRoute";
import { Hills, RouteGesture } from "@/components/route/RouteArt";
import { isDemoMode } from "@/lib/demo";
import { getHomeData, type JourneyKey } from "@/lib/home-data";
import { pickLocale, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { SCENES, type Scene } from "@/lib/media";
import { listPackageViews } from "@/lib/packages";
import { PHOTOS } from "@/lib/photos";
import { getActiveCancellationPolicy } from "@/lib/policy";
import { isStripeConfigured } from "@/lib/stripe";

function paymentNote(isPt: boolean) {
  if (isStripeConfigured()) {
    return isPt ? "Cartão ou Pix, dentro da plataforma" : "Card or Pix, on the platform";
  }
  if (isDemoMode()) {
    return isPt
      ? "Ambiente de demonstração: reservas daqui não são vendas reais"
      : "Demo environment: bookings here are not real sales";
  }
  return isPt ? "Pagamentos ainda não estão ativos" : "Payments are not active yet";
}

const PROBLEMS: { key: JourneyKey; scene: Scene; en: [string, string]; pt: [string, string] }[] = [
  {
    key: "cpf",
    scene: SCENES.paperwork,
    en: [
      "The counter speaks Portuguese",
      "CPF, bank and Federal Police happen face to face. Someone sits beside you, interprets and keeps the papers in order.",
    ],
    pt: [
      "O balcão só fala português",
      "CPF, banco e Polícia Federal acontecem cara a cara. Alguém senta ao seu lado, traduz e mantém os papéis em ordem.",
    ],
  },
  {
    key: "health",
    scene: SCENES.health,
    en: [
      "You need a doctor and don't know the door",
      "SUS, private clinic or insurance: each one starts differently. You go in with someone who interprets the whole visit.",
    ],
    pt: [
      "Você precisa de médico e não sabe por onde entrar",
      "SUS, particular ou convênio: cada um começa de um jeito. Você entra com alguém que traduz a consulta inteira.",
    ],
  },
  {
    key: "housing",
    scene: SCENES.housing,
    en: [
      "The rental talk moves faster than you",
      "Viewings and conditions come in Portuguese. You hear every question and every answer before you decide.",
    ],
    pt: [
      "A conversa do aluguel anda mais rápido que você",
      "Visitas e condições vêm em português. Você entende cada pergunta e cada resposta antes de decidir.",
    ],
  },
];

function faq(locale: Locale, policyBody: string) {
  return locale === "pt"
    ? [
        {
          q: "O preço muda depois do cadastro?",
          a: "Não. O valor do serviço, do detalhe e do checkout é o mesmo: o total que você paga.",
        },
        { q: "Posso cancelar?", a: policyBody },
        {
          q: "O especialista é médico ou advogado?",
          a: "Não. Ele acompanha, traduz e organiza. Cada serviço publica o próprio limite.",
        },
        {
          q: "As taxas dos órgãos estão no preço?",
          a: "Não. Taxa oficial, consulta e chip são pagos por você direto a quem cobra.",
        },
      ]
    : [
        {
          q: "Does the price change after I sign up?",
          a: "No. The amount on the service, the detail page and the checkout is the same: the total you pay.",
        },
        { q: "Can I cancel?", a: policyBody },
        {
          q: "Is the specialist a doctor or a lawyer?",
          a: "No. They go with you, interpret and organize. Each service publishes its own limit.",
        },
        {
          q: "Are official fees in the price?",
          a: "No. You pay official fees, the appointment and the SIM card directly to whoever charges them.",
        },
      ];
}

export default async function HomePage() {
  const locale = await getLocale();
  const isPt = locale === "pt";
  const [home, packages, policy] = await Promise.all([
    getHomeData(locale),
    listPackageViews(locale),
    getActiveCancellationPolicy(),
  ]);
  const { cheapest, journey, bento, demoWeek, specialists, guides } = home;
  const [lead, ...tiles] = bento;
  const photoByService = new Map(journey.map((stop) => [stop.service.id, PHOTOS[stop.key]]));
  const allDemo = specialists.length > 0 && specialists.every((item) => item.isDemo);

  return (
    <>
      <section className="gt-hero">
        <div className="gt-container">
          <div className="gt-hero-text">
            <h1 className="gt-display">
              {isPt ? "Seus primeiros 30 dias no " : "Your first 30 days in "}
              <span className="whitespace-nowrap">
                <RouteGesture>Rio</RouteGesture>,
              </span>
              {isPt ? " com alguém ao seu lado." : " with someone beside you."}
            </h1>
            <p className="gt-lead mt-7 max-w-[52ch]">
              {isPt
                ? "Um especialista bilíngue vai com você ao CPF, ao banco e à clínica. Preço fechado, horário marcado e limites claros."
                : "A bilingual specialist goes with you to the CPF office, the bank and the clinic. Closed price, set time, clear limits."}
            </p>
            <form action="/services" role="search" className="gt-search mt-8 max-w-[520px]">
              <label className="sr-only" htmlFor="home-search">
                {isPt ? "Do que você precisa?" : "What do you need?"}
              </label>
              <input
                id="home-search"
                name="q"
                placeholder={isPt ? "CPF, banco, clínica" : "CPF, bank, clinic"}
              />
              <button className="gt-btn gt-btn-primary" type="submit">
                {isPt ? "Ver horários" : "See times"}
              </button>
            </form>
            {cheapest && (
              <p className="mt-5 max-w-[52ch]">
                {isPt ? "A partir de " : "From "}
                <strong>{cheapest.price}</strong>
                {isPt ? " com " : " with "}
                {cheapest.specialistName}
                {cheapest.isDemo && (isPt ? " (perfil de demonstração)" : " (demo profile)")}.
                {cheapest.nextTimes[0] && (
                  <>
                    {isPt ? " Próximo horário: " : " Next open time: "}
                    {cheapest.nextTimes[0]}.
                  </>
                )}
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-x-6">
              <Link href="/packages" className="gt-link">
                {isPt ? "Comparar pacotes" : "Compare packages"}
              </Link>
              <Link href="/arrival" className="gt-link">
                {isPt ? "Montar minha lista de chegada" : "Build my arrival list"}
              </Link>
            </div>
          </div>
          <SceneMedia
            scene={SCENES.arrival}
            loop
            eager
            className="gt-hero-scene"
            sizes="(min-width: 1000px) 70vw, 100vw"
          />
          {journey.length > 0 && <JourneyPanel stops={journey} />}
        </div>
      </section>

      <PageRoute>
        <section className="gt-section is-white">
          <div className="gt-container">
            <h2 className="gt-title gt-milestone max-w-[18ch]">
              {isPt ? "Três coisas travam o primeiro mês" : "Three things stall a first month"}
            </h2>
            <ProblemStory
              problems={PROBLEMS.map((problem) => {
                const stop = journey.find((item) => item.key === problem.key);
                const [title, text] = isPt ? problem.pt : problem.en;
                return {
                  key: problem.key,
                  title,
                  text,
                  scene: problem.scene,
                  link: stop
                    ? {
                        href: `/services/${stop.service.id}`,
                        label: `${stop.label} · ${stop.service.price}`,
                      }
                    : null,
                };
              })}
            />
          </div>
        </section>

        <section className="gt-section">
          <div className="gt-container">
            <h2 className="gt-title gt-milestone max-w-[20ch]">
              {isPt ? "Escolha só o que falta" : "Book only what you're missing"}
            </h2>
            {lead ? (
              <Reveal className="gt-bento mt-12">
                <Link href={`/services/${lead.id}`} className="gt-tile is-lead">
                  <TilePhoto photo={photoByService.get(lead.id)} locale={locale} />
                  <h3 className="max-w-[16ch] text-3xl font-bold tracking-tight">{lead.title}</h3>
                  <p className="mt-3 max-w-[48ch] text-[var(--muted)]">{lead.description}</p>
                  {lead.nextTimes.length > 0 && (
                    <div className="mb-8 mt-7">
                      <p className="text-sm text-[var(--muted)]">
                        {isPt ? "Próximos horários" : "Next open times"}
                      </p>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {lead.nextTimes.map((time) => (
                          <li key={time} className="rounded-xl bg-[var(--brand-soft)] px-3.5 py-2 font-semibold text-[var(--brand-dark)]">
                            {time}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="mt-auto flex flex-wrap items-end justify-between gap-3">
                    <p>
                      {lead.specialistName}
                      {lead.isDemo && (isPt ? " (demonstração)" : " (demo)")}, {lead.duration}
                      {lead.limit && (
                        <span className="block text-sm text-[var(--muted)]">{lead.limit}</span>
                      )}
                    </p>
                    <p className="gt-price">{lead.price}</p>
                  </div>
                </Link>
                {tiles.map((service, index) => (
                  <Link
                    key={service.id}
                    href={`/services/${service.id}`}
                    className={`gt-tile ${index >= 4 ? "is-wide" : ""}`}
                  >
                    <TilePhoto photo={photoByService.get(service.id)} locale={locale} />
                    <h3 className="text-lg font-bold leading-snug tracking-tight">{service.title}</h3>
                    {service.limit && (
                      <p className="mb-5 mt-2 text-sm text-[var(--muted)]">{service.limit}</p>
                    )}
                    <p className="mt-auto flex items-baseline justify-between gap-3">
                      <span className="text-sm text-[var(--muted)]">{service.duration}</span>
                      <strong className="text-xl">{service.price}</strong>
                    </p>
                  </Link>
                ))}
                <Link href="/services" className="gt-tile is-solid is-close">
                  <h3 className="text-lg font-bold">
                    {isPt
                      ? `Ver os ${home.serviceCount} serviços`
                      : `See all ${home.serviceCount} services`}
                  </h3>
                  <p className="mt-2">
                    {isPt
                      ? "Filtre por idioma, bairro, preço e duração."
                      : "Filter by language, neighborhood, price and duration."}
                  </p>
                </Link>
              </Reveal>
            ) : (
              <p className="mt-6">
                {isPt
                  ? "Nenhum especialista tem horário aberto agora. Os guias gratuitos continuam disponíveis abaixo."
                  : "No specialist has open times right now. The free guides below are still available."}
              </p>
            )}
          </div>
        </section>

        {journey[0] && demoWeek && (
          <section className="gt-section is-night">
            <div className="gt-container">
              <h2 className="gt-title gt-milestone max-w-[20ch]">
                {isPt ? "Do horário ao pagamento, sem surpresa" : "From open time to payment, no surprises"}
              </h2>
              <Reveal className="mt-12">
                <HowItWorks service={journey[0].service} week={demoWeek} paymentNote={paymentNote(isPt)} />
              </Reveal>
            </div>
          </section>
        )}

        {specialists.length > 0 && (
          <section className="gt-section is-white">
            <div className="gt-container">
              <h2 className="gt-title gt-milestone max-w-[20ch]">
                {isPt ? "Você sabe quem vai com você" : "You know who is going with you"}
              </h2>
              <p className="gt-lead mt-4 max-w-[56ch]">
                {allDemo
                  ? isPt
                    ? "Estes perfis são de demonstração e mostram como a página funciona."
                    : "These are demo profiles. They show how the page works."
                  : isPt
                    ? "Nome, idiomas e bairros aparecem antes de você reservar."
                    : "Name, languages and neighborhoods appear before you book."}
              </p>
              <Reveal className="mt-12 grid gap-4 lg:grid-cols-2">
                {specialists.slice(0, 4).map((item) => (
                  <article key={item.id} className="gt-person">
                    <PersonAvatar name={item.name} photoUrl={item.photoUrl} size={112} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-2xl font-bold tracking-tight">{item.name}</h3>
                        {item.isDemo && (
                          <span className="gt-demo-tag">
                            {isPt ? "Perfil de demonstração" : "Demo profile"}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-[var(--muted)]">{item.languages}</p>
                      <p className="text-[var(--muted)]">{item.neighborhoods}</p>
                      <p className="mt-4">
                        {item.services.length} {isPt ? "serviços a partir de" : "services from"}{" "}
                        <strong>{item.fromPrice}</strong>
                      </p>
                      <p className="text-sm text-[var(--muted)]">{item.rating}</p>
                      <Link href={`/specialists/${item.id}`} className="gt-link mt-2">
                        {isPt ? "Ver perfil de" : "See"} {item.name}
                        {isPt ? "" : "'s profile"}
                      </Link>
                    </div>
                  </article>
                ))}
              </Reveal>
              <Link href="/specialists" className="gt-link mt-6">
                {isPt ? "Ver todos os especialistas" : "See all specialists"}
              </Link>
            </div>
          </section>
        )}

        <section className="gt-section">
          <div className="gt-container">
            <h2 className="gt-title gt-milestone max-w-[20ch]">
              {isPt ? "Ou resolva a chegada de uma vez" : "Or settle the arrival in one go"}
            </h2>
            <p className="gt-lead mt-4 max-w-[56ch]">
              {isPt
                ? "Um pacote reúne vários encontros com o mesmo especialista, por um preço só."
                : "A package joins several meetings with the same specialist, for one price."}
            </p>
            <Reveal className="mt-12">
              <PackageCards packages={packages} locale={locale} />
            </Reveal>
            <Link href="/packages#compare" className="gt-link mt-6">
              {isPt ? "Comparar lado a lado" : "Compare side by side"}
            </Link>
          </div>
        </section>

        <section className="gt-section is-white">
          <div className="gt-container">
            <h2 className="gt-title gt-milestone max-w-[20ch]">
              {isPt ? "Prefere fazer sozinho? Leia antes" : "Rather do it alone? Read first"}
            </h2>
            <Reveal className="mt-12">
              {guides.map((guide) => (
                <Link key={guide.slug} href={`/playbooks/${guide.slug}`} className="gt-guide">
                  <h3 className="text-xl font-bold tracking-tight">{guide.title}</h3>
                  <p className="max-w-[60ch] text-[var(--muted)]">{guide.summary}</p>
                </Link>
              ))}
            </Reveal>
            <Link href="/playbooks" className="gt-link mt-6">
              {isPt ? "Ver todos os guias gratuitos" : "See all free guides"}
            </Link>
          </div>
        </section>

        <section className="gt-section">
          <div className="gt-container">
            <h2 className="gt-title gt-milestone max-w-[20ch]">
              {isPt ? "Até onde o especialista vai" : "How far the specialist goes"}
            </h2>
            <div className="mt-12 grid gap-10 md:grid-cols-2 md:gap-16">
              <div>
                <h3 className="gt-h3">{isPt ? "Faz com você" : "Does with you"}</h3>
                <ul className="mt-5 space-y-3">
                  {(isPt
                    ? [
                        "Vai junto e traduz a conversa",
                        "Ajuda a separar os documentos pedidos",
                        "Registra o que foi feito e o que falta",
                      ]
                    : [
                        "Goes along and interprets the conversation",
                        "Helps you gather the documents requested",
                        "Records what was done and what is left",
                      ]
                  ).map((item) => (
                    <CheckItem key={item}>{item}</CheckItem>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="gt-h3">{isPt ? "Não faz" : "Does not do"}</h3>
                <ul className="mt-5 space-y-3">
                  {(isPt
                    ? [
                        "Diagnóstico, receita ou tratamento",
                        "Parecer jurídico ou assessoria de imigração",
                        "Promessa de CPF, conta aberta ou imóvel",
                      ]
                    : [
                        "Diagnosis, prescription or treatment",
                        "Legal opinion or immigration advice",
                        "Promise of a CPF, an open account or a home",
                      ]
                  ).map((item) => (
                    <CheckItem key={item} out>
                      {item}
                    </CheckItem>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="gt-section is-white">
          <div className="gt-container">
            <h2 className="gt-title gt-milestone max-w-[20ch]">
              {isPt ? "Perguntas antes de reservar" : "Questions before you book"}
            </h2>
            <div className="gt-faq mt-12 max-w-[860px]">
              {faq(locale, pickLocale(locale, policy.bodyPt, policy.bodyEn)).map((item) => (
                <details key={item.q}>
                  <summary>
                    {item.q}
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M9 2v14M2 9h14" />
                    </svg>
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </PageRoute>

      <section className="gt-closing is-night">
        <Hills tone="night" />
        <div className="gt-container">
          <h2 className="gt-display max-w-[14ch]">
            {isPt ? "Comece pelo que é mais urgente." : "Start with what can't wait."}
          </h2>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/services" className="gt-btn gt-btn-light">
              {isPt ? "Ver horários" : "See times"}
            </Link>
            <Link href="/arrival" className="gt-btn gt-btn-ghost">
              {isPt ? "Montar minha lista de chegada" : "Build my arrival list"}
            </Link>
          </div>
          <LogoJourney locale={locale} />
        </div>
      </section>
    </>
  );
}

function TilePhoto({
  photo,
  locale,
}: {
  photo: (typeof PHOTOS)[JourneyKey] | undefined;
  locale: Locale;
}) {
  if (!photo) return null;
  return (
    <div className="gt-tile-photo">
      <Image
        src={photo.src}
        alt={pickLocale(locale, photo.altPt, photo.altEn)}
        fill
        sizes="(min-width: 1000px) 560px, 100vw"
      />
    </div>
  );
}
