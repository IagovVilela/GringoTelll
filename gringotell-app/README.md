# GringoTell

Paid Rio pilot: assisted arrival for foreigners. Checkout holds the selected time for 30 minutes. The specialist is notified only after payment or card authorization. Pix is charged immediately; card is authorized first and captured when the specialist accepts. Without Stripe, production blocks new bookings. Demo payments run only locally or with `DEMO_MODE=true` and are labeled `isDemo`. Stripe test checkouts are labeled `isTest` and stay out of payouts and real metrics.

Identity documents are stored privately. On Railway, create a volume mounted at `/data`, set `STORAGE_DIR=/data`, and redeploy. Files then survive deploys. In production, uploads fail if `STORAGE_DIR` is missing. A missing file returns 404 after the permission check. Only the owning specialist and an admin can read a document.

The Railway pre-deploy command is `prisma db push && npm run db:backfill && npm run db:seed`. It no longer uses `--accept-data-loss`. `db:backfill` fills `requestSentAt` on old non-hold bookings and package `scheduledAt` when that can be done without overlapping another booking. Prefer `prisma migrate deploy` after `_prisma_migrations` is baselined on production; until then `db push` without data-loss stays additive and fails closed.

Cancellation percentages stay unpublished until approved.

```bash
npx prisma migrate deploy
npx tsx prisma/backfill.ts
npx tsx prisma/seed.ts
npm run dev
```

Cancellation percentages stay unpublished until a policy option is approved.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
