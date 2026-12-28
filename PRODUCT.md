# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: foreigners arriving in Rio de Janeiro for the first 30 days without corporate relocation — students, nomads, and expats. They need a named local specialist for health navigation, bureaucracy, and settling in.

Secondary: verified Brazilian specialists who deliver in-person or accompanied help, and the platform owner/admin who verifies specialists, handles cancellations, disputes, refunds, and payouts.

## Product Purpose

GringoTell is assisted arrival in Rio. A foreigner finds a verified specialist, books a closed-price service or package, pays on the platform, and gets help with CPF, banking, clinic visits, and daily setup. Success is a completed, paid booking with a named specialist, clear limits, and a recorded outcome.

## Positioning

Assisted installation in the first 30 days in Rio, with a named verified specialist, closed price, and explicit limits: the specialist accompanies and interprets; they do not provide medical, legal, or immigration services. Trust is the product.

## Operating Context

Visitors browse guides, services, packages, and an arrival list in Portuguese and English. Clients book, pay, chat, confirm completion, request cancellation, or open a dispute. Specialists manage availability, verification, and jobs. Admin operates verification, bookings, refunds, disputes, payouts, and reports. Timezone is America/Sao_Paulo. Demo and QA accounts are excluded from real metrics and payouts.

## Capabilities and Constraints

- Next.js app in `gringotell-app` with Prisma and PostgreSQL.
- Current prices and 20% platform commission stay as approved.
- Existing data stays.
- Full EN/PT UI.
- Bookable specialist requires APPROVED status, private ID document, verified timestamps, and video.
- Cancellation proposal approved by the owner on 28/12/2026: full refund until 24 hours before, 50% after that, full refund if the specialist cancels or does not attend, no refund if the client does not attend, one free reschedule until 24 hours before, unused package meetings refunded proportionally, CDC article 49 withdrawal right preserved.
- Do not invent specialists, reviews, testimonials, metrics, prices, neighborhoods, availability, guarantees, or results. Demo/QA is never proof.
- Do not copy Energon palette, copy, assets, or identity.

## Brand Commitments

- Name: GringoTell.
- Tagline already in product: Assisted arrival in Rio / Chegada acompanhada no Rio.
- Voice: practical, bilingual, specific to Rio arrival. No relocation-agency or generic SaaS claims.
- Visual preference recorded 28/12/2026, replacing the earlier "category standard" choice: the owner found the site generic and static and chose LineaPrompt as the main visual reference for skin and tone. Marketing is about 80% Linea, booking and checkout about 40%, specialist and admin about 25% (tokens and finish only). In conflict, the functional reference wins on the task and Linea wins on finish. The result must not pass for Linea with another logo.
- Signature: the 30-day route, a path line with milestones on the profile of Rio's hills. Petrol blue is the action color, green means done, orange appears only on the route.
- Pinned references in `Referencia]/PIN.md` beat generic Impeccable suggestions. For task logic, home and packages follow Deel, Wise, Linear, and Remote. Services follow Airbnb, Fresha, and TaskRabbit. Calendar follows Cal.com, Airbnb, and Fresha. Checkout follows Wise and Airbnb. Specialist agenda follows Fresha, Cal.com, and Ramp. Admin follows Ramp, Attio, and Linear. Mirror system, rhythm, hierarchy, components, and interaction. Do not copy identity, palette, copy, photo, icon, claim, or asset.

## Evidence on Hand

- Live catalog, packages, playbooks, and demo accounts in the database.
- Pilot strategy in `docs/pilot-strategy.md`.
- The seven published specialists are demo accounts (`User.isDemo`). They carry a demo label in the UI and never count as proof.
- The owner will supply Rio and specialist photos. Slots live in `gringotell-app/src/lib/photos.ts`; layouts must work with them empty.
- No licensed Rio photography set, named public testimonials, or audited outcome metrics on hand. Do not fabricate them.

## Product Principles

- Show the real offer, price, specialist, and next step before signup.
- Keep health, bureaucracy, and housing limits explicit.
- Operate booking, checkout, specialist, and admin without ambiguous status.
- Preserve approved commercial rules and existing data.

## Accessibility & Inclusion

The redesign brief requires WCAG AA contrast, visible focus, labeled fields, keyboard calendar/checkout, status not by color alone, and usable EN/PT on desktop and phone.
