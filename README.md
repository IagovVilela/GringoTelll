# GringoTell

**Live in Brazil, not just visit.**

Plataforma que conecta estrangeiros no Brasil a brasileiros especializados verificados — para saúde, burocracia e vida cotidiana.

## Estrutura do projeto

```
GringoTell/
├── docs/                    # Estratégia, validação, B2B outreach
│   ├── brand-validation.md
│   ├── pilot-strategy.md
│   ├── b2b-outreach.md
│   └── validation/          # Kit de validação manual (Fase 0)
└── gringotell-app/          # Aplicação Next.js (MVP)
```

## Quick start

```bash
cd gringotell-app
npm install
npm run db:push
npm run db:seed
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000)

## Contas demo (após seed)

| Email | Senha | Papel |
|-------|-------|-------|
| admin@gringotell.com | password123 | Admin |
| john@example.com | password123 | Foreigner |
| maria@example.com | password123 | Specialist (saúde) |
| carlos@example.com | password123 | Specialist (burocracia) |

## Stack

- **Next.js 16** (App Router) + TypeScript
- **Prisma** + SQLite (dev) / PostgreSQL (prod)
- **Stripe** (pagamentos — opcional no dev)
- **Tailwind CSS 4**

## Features MVP

- [x] Cadastro (estrangeiro / especialista / admin)
- [x] Login com sessão por cookie
- [x] Catálogo de serviços por categoria
- [x] Playbooks gratuitos com checklist
- [x] Agendamento de serviços
- [x] Pagamento via Stripe Checkout (quando configurado)
- [x] Reviews pós-serviço
- [x] Painel admin (verificação de especialistas)
- [x] Dashboard do especialista
- [x] Chat in-app por booking
- [x] E-mails transacionais via Resend
- [x] Gestão de status de booking (especialista/admin)
- [x] Pacotes (First 30 Days, etc.)
- [x] Página de parceiros B2B
- [x] Privacidade e termos (LGPD)
- [x] Alternância de idioma EN/PT
- [x] Disclaimers de saúde e burocracia

## Variáveis de ambiente

Copie `.env.example` para `.env`:

```env
DATABASE_URL="file:./dev.db"
SESSION_SECRET="change-me"
STRIPE_SECRET_KEY="sk_test_..."        # opcional
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
NEXT_PUBLIC_APP_URL="http://localhost:3000"
RESEND_API_KEY="re_..."                  # opcional
RESEND_FROM_EMAIL="GringoTell <onboarding@resend.dev>"
```

## Piloto

- **Cidade:** Rio de Janeiro
- **Verticais:** Saúde + Burocracia
- Ver [docs/pilot-strategy.md](docs/pilot-strategy.md)

## Documentação

- [Validação de marca](docs/brand-validation.md)
- [Kit validação manual](docs/validation/manual-validation-kit.md)
- [Outreach B2B](docs/b2b-outreach.md)

## Deploy (Railway — produção demo)

**URL:** https://gringotell-web-production.up.railway.app

Credenciais demo: [docs/DEMO-CREDENTIALS.md](docs/DEMO-CREDENTIALS.md) (senha: `password123`)

```bash
# Primeiro deploy / atualizar
railway link --project GringoTell
railway service gringotell-web
railway up

# Banco + seed (se release não rodar automaticamente)
railway service Postgres
# use DATABASE_PUBLIC_URL do Railway localmente:
npm run railway:release
```

Variáveis no serviço `gringotell-web`:
- `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
- `NEXT_PUBLIC_APP_URL` = URL pública do Railway
- `NODE_ENV` = `production`

## Deploy (Vercel)

1. Push para GitHub
2. Import no Vercel
3. Configurar `DATABASE_URL` (PostgreSQL — Vercel Postgres ou Neon)
4. Configurar variáveis Stripe
5. `npx prisma migrate deploy && npx prisma db seed`
