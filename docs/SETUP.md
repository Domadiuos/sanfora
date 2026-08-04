# Setup — from a fresh clone to a running dev server

Follow these in order. Each step assumes the previous one succeeded.

## Prerequisites

- Node.js 20+ (`node -v` to check)
- A Supabase account (free tier is enough to start) — [supabase.com](https://supabase.com)
- Git

## 1. Clone and install dependencies

```bash
git clone <repo-url> sanfora
cd sanfora
npm install
```

`npm install` also runs `prisma generate` automatically afterward (via the
`postinstall` script) — but it will produce a harmless warning at this point
because `.env` doesn't exist yet. That's expected; it's resolved in step 3.

## 2. Create the Supabase project

1. Create a new project at [supabase.com](https://supabase.com/dashboard).
2. Set a strong database password when prompted — you'll need it for the
   connection strings below. Save it somewhere safe (a password manager, not
   a text file in the repo).
3. Wait for provisioning to finish (a couple of minutes).
4. In **Storage**, create a new bucket. Name it to match
   `SUPABASE_STORAGE_BUCKET` in your `.env` (default suggestion:
   `sanfora-media`). Make it **public** for now — product images need to be
   publicly readable; access control for admin-only assets can be revisited
   later if the media library ever holds non-public files.

## 3. Configure environment variables

```bash
cp .env.example .env
```

Fill in every value in `.env`. Where to find each one:

- `DATABASE_URL` and `DIRECT_URL` — Project Settings → Database → Connection
  string. Supabase shows both a "Transaction" (pooled, port 6543) and
  "Session" (direct, port 5432) string — `DATABASE_URL` gets the pooled one
  with `?pgbouncer=true` appended, `DIRECT_URL` gets the direct one.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` — Project Settings → API.
- `BETTER_AUTH_SECRET` — generate one locally, don't reuse across
  environments:
  ```bash
  openssl rand -base64 32
  ```
- `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` — `http://localhost:3000` for
  local dev.
- `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` — your own values; the password
  is only used once, at seed time (step 6). Brand details (WhatsApp number,
  social links, support email) are pre-filled with real SANFORA info
  directly in `prisma/seed.ts` — no env vars needed for those.

## 4. Apply the database schema

```bash
npm run prisma:migrate:deploy
```

This applies every migration already committed under `prisma/migrations/`
in order, without generating a new one — appropriate for a fresh database
that should exactly match the checked-in migration history.

(Once you're actively developing and changing `schema.prisma` yourself,
you'll use `npm run prisma:migrate:dev` instead — see the "Changing the
database schema" section in [README.md](./README.md).)

## 5. Generate Prisma Client

```bash
npm run prisma:generate
```

(This also runs automatically after every `npm install`, but running it
explicitly here confirms your `DATABASE_URL` is wired correctly before you
move on.)

## 6. Seed initial data

```bash
npm run prisma:seed
```

This creates:
- The single `Store` row (`SANFORA`)
- Its four `Settings` rows (General, SEO, Shipping, WhatsApp) with sane
  defaults
- One `User` with `role = OWNER`, using `SEED_OWNER_EMAIL` /
  `SEED_OWNER_PASSWORD` from your `.env`

Verify it worked:
```bash
npm run prisma:studio
```
Opens a browser GUI — check the `stores` and `users` tables have one row
each.

## 7. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

At this point in the project (infrastructure phase complete, presentation
layer not built yet), there's no storefront or admin UI to see — this step
just confirms the app boots cleanly against your configured database. The
next phase (Authentication, then the UI) is tracked separately.

## Troubleshooting

- **`prisma generate` fails with a connection error during `npm install`**:
  expected if `.env` doesn't exist yet — harmless, re-run
  `npm run prisma:generate` after step 3.
- **Migration fails with something about prepared statements**: you're
  probably pointing `DIRECT_URL` at the pooled (6543) connection instead of
  the direct (5432) one — double check step 3.
- **Seed fails with "Missing required env var"**: one of
  `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` isn't set in `.env`.
