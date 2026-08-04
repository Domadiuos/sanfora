# SANFORA Platform

Storefront + admin CMS for [SANFORA](https://sanfora.eg) — minimal stainless steel
accessories. Built single-tenant today, architected so a second brand could
run on the same codebase without a rewrite.

This is not just a store front end. It's the foundation of the SANFORA
ecosystem: a catalog with real inventory tracking, an order pipeline that
notifies the owner over WhatsApp, and an admin CMS built for someone running
the business day to day — not just a developer.

## Tech stack

| Layer | Choice | Why (short version — full reasoning in [ARCHITECTURE.md](./ARCHITECTURE.md)) |
|---|---|---|
| Framework | Next.js (App Router) | Server Components for the storefront (fast, SEO-friendly), Route Handlers double as the API layer — one codebase, no separate backend to deploy |
| Language | TypeScript (strict) | Catalog/order data touches money and inventory counts — type safety pays for itself immediately here |
| Styling | Tailwind CSS + shadcn/ui | Utility-first for the custom editorial storefront design, shadcn for admin CMS primitives (tables, dialogs, forms) without shipping a heavy component library |
| ORM | Prisma | Type-safe queries generated straight from `schema.prisma`, first-class Postgres support, mature migration tooling |
| Database | PostgreSQL (Supabase) | Managed Postgres with backups, plus Storage and (optionally, later) Auth under one project |
| Storage | Supabase Storage | Product images live as objects with URLs in the DB — never base64 in a column |
| Auth | Better Auth | TypeScript-native, self-hosted (we own the user table), no vendor lock-in — see ARCHITECTURE.md for the comparison against Auth.js/Clerk |
| Deployment | Vercel | Native Next.js support, zero-config previews per PR |

## Folder structure

```
sanfora/
├── prisma/
│   ├── schema.prisma           # single source of truth for the data model
│   ├── migrations/             # committed migration history — never edited after the fact
│   └── seed.ts                 # creates Store, Settings, and the first OWNER account
├── src/
│   ├── app/
│   │   ├── (storefront)/       # customer-facing: home, collections, product, cart, checkout
│   │   ├── (admin)/            # CMS: dashboard, products, orders, customers, media, settings
│   │   ├── api/                # Route Handlers — thin, delegate to services/
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/                 # shadcn primitives
│   │   ├── storefront/
│   │   └── admin/
│   ├── lib/
│   │   ├── db.ts                # Prisma Client singleton
│   │   ├── auth.ts               # Better Auth config
│   │   └── validation/           # Zod schemas, shared by forms and API routes
│   ├── services/                 # business logic (order creation, inventory adjustments, ...)
│   └── config/                    # static app-wide constants — NOT store data (that lives in Settings, in the DB)
├── .env.example
├── package.json
├── README.md          ← you are here
├── SETUP.md           ← first-time local setup, step by step
└── ARCHITECTURE.md    ← why things are built the way they are
```

The rule that keeps this from turning into spaghetti: `app/` only does
routing and composition, `services/` holds the actual business logic, and
`lib/validation/` holds the Zod schemas both forms and API routes validate
against — so a rule like "quantity must be positive" is written once.

## Development workflow

Day-to-day, once you're set up (see [SETUP.md](./SETUP.md) for the first run):

```bash
npm run dev              # start the dev server at localhost:3000
```

**Changing the database schema:**
1. Edit `prisma/schema.prisma`
2. `npm run prisma:migrate:dev` — creates a new migration file and applies it locally
3. Commit the new file under `prisma/migrations/` along with your code change

Never hand-edit a migration file that's already been applied anywhere
(including your own local DB) or already committed — if a migration turns
out to be wrong, write a new migration that corrects it. This keeps
migration history a reliable, replayable log instead of a moving target.

**Before opening a PR:**
```bash
npm run typecheck
npm run lint
npm run format:check
```
(`husky` + `lint-staged` also run lint/format automatically on staged files
at commit time, so this is mostly a safety net.)

**Inspecting data:**
```bash
npm run prisma:studio    # opens a GUI against your local DB
```

## Documentation map

- **New to the project?** Start with [SETUP.md](./SETUP.md).
- **Wondering why something is built a certain way?** Check [ARCHITECTURE.md](./ARCHITECTURE.md) first — it exists specifically so decisions don't get re-litigated or accidentally reversed.
