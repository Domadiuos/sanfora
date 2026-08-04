# Architecture

This document exists so decisions don't get re-litigated or accidentally
reversed by someone who wasn't in the room when they were made. If you're
about to do something this document argues against, that's a signal to
either follow the existing pattern or open a discussion about changing this
document — not to quietly diverge.

## 1. Why each technology was chosen

### Next.js (App Router)
One codebase serves both the public storefront and the admin CMS, and Route
Handlers under `app/api/` double as the backend — no separate API service to
deploy, version, or keep in sync. Server Components let the storefront ship
fast, SEO-relevant pages without a client-side data-fetching waterfall,
which matters directly for a catalog site where product pages are the
product.

### TypeScript, strict mode
This system touches money (prices, discounts, totals) and physical stock
counts. A typo that silently becomes `undefined` in a price calculation is
the kind of bug that costs real money before anyone notices. Strict mode is
non-negotiable here, not a style preference.

### Tailwind CSS + shadcn/ui
The storefront needs a distinctive, minimal "fashion house" visual identity
— that's hand-built with Tailwind utilities, not off-the-shelf components.
The admin CMS needs the opposite: boring, correct, fast-to-build tables,
forms, and dialogs — that's what shadcn/ui primitives are for. Using both
means we're not fighting a component library's opinions on the storefront,
and not hand-rolling a data table from scratch for the fifth time in the
admin.

### Prisma + PostgreSQL (via Supabase)
Prisma gives us a typed query API generated directly from the schema, so a
model change that breaks a query is a compile error, not a production bug.
Postgres was chosen over a NoSQL option specifically because this domain is
relentlessly relational — orders reference customers reference users,
variants reference products reference categories — and we want the database
itself enforcing those relationships (foreign keys, cascade rules), not
application code hoping it remembered to check.

Supabase specifically: managed Postgres with backups, plus Storage under
the same project, without paying for and wiring together two separate
vendors for what is, at this stage, one small app.

### Supabase Storage for media
Product images are objects with a URL stored in the `Media` table — never
base64 in a database column. Base64-in-DB bloats every query that touches
the row, defeats CDN caching, and makes the database backup balloon with
binary data it isn't good at storing. Object storage is what it's for.

### Better Auth
As of when this decision was made, Auth.js's own maintainers were directing
new projects toward Better Auth, and Better Auth had taken over Auth.js's
maintenance — so this wasn't a contrarian pick, it was the converged
recommendation. Concretely, it gives us: a TypeScript-native library that
owns the user/session data in our own Postgres (no vendor lock-in, no
per-MAU pricing as the store grows), a real plugin system if we need 2FA or
passkeys later, and a maintained migration path rather than a legacy
library in a holding pattern.

We evaluated it against:
- **Clerk** — faster to a working login screen, but hosted (data leaves our
  DB) and priced per monthly active user, which turns into real cost at
  scale for a store that's meant to grow.
- **Auth.js (NextAuth) v5** — mature, but its own maintainers now point new
  projects to Better Auth; picking it today would mean starting on the
  library its ecosystem is migrating away from.

### Vercel
Native Next.js deployment (the framework author's own platform), zero-config
preview deployments per pull request — meaningful for a project multiple
developers will touch over time, since every PR gets a real, shareable
preview before merge.

## 2. Folder responsibilities

```
src/app/            routing + composition ONLY. A page file assembles
                     components and calls services/lib — it does not
                     contain business logic itself.
src/app/api/         Route Handlers. Thin: parse/validate the request
                     (via lib/validation), call a service function, return
                     the result. If a route handler is more than ~20 lines,
                     the logic probably belongs in services/ instead.
src/components/ui/   shadcn primitives, generated/customized, not hand-
                     rolled.
src/components/storefront/, /admin/
                     feature components, each owned by one side of the app.
                     A component doesn't reach across this boundary.
src/lib/db.ts        the Prisma Client singleton (see §4 — why this exists
                     as a singleton).
src/lib/auth.ts      Better Auth configuration.
src/lib/validation/  Zod schemas. A schema here is the single definition of
                     "what a valid Product looks like" — both a form and an
                     API route import the same schema, so validation logic
                     is never duplicated or allowed to drift between client
                     and server.
src/services/        business logic that isn't just a database read/write —
                     e.g. "create an order" means: validate stock, create
                     the Order + OrderItems, decrement Inventory, write the
                     first OrderStatusHistory row, and (later) fire the
                     WhatsApp notification — as one function, one place,
                     one thing to test.
src/config/          static, code-level constants that are genuinely fixed
                     at deploy time (e.g. supported locales). Anything the
                     store owner might reasonably want to change — store
                     name, WhatsApp number, shipping cost — lives in the
                     Settings tables in the database, not here. If you're
                     tempted to hardcode something business-specific into
                     config/, that's the signal it belongs in Settings
                     instead.
```

## 3. Database philosophy

The full reasoning for every model and relation lives in
[`database-design-review.md`](./database-design-review.md) — this section
is the summary of the *principles*, not a restatement of every field.

**Single-tenant today, multi-tenant-shaped from day one.** Every table that
holds store-specific data carries a `storeId`. There is exactly one `Store`
row right now. If a second SANFORA-style brand ever launches on this
platform, it's a second row and a tenant-resolution layer — not a schema
migration touching every table.

**Soft delete by default, with two deliberate, documented exceptions.**
Catalog, identity, and settings models carry `deletedAt`. `Order`,
`OrderItem`, and `OrderStatusHistory` do not — they're financial records,
and their lifecycle is expressed through `OrderStatus` (culminating in
`CANCELLED`, never in a delete flag) so there's never ambiguity between "this
order was cancelled" and "this order was hidden." Pure dependent join/attribute
rows (`VariantOption`, `ProductMedia`) also skip `deletedAt` — they only ever
exist alongside their parent and are hard-deleted via cascade, so a
soft-delete flag on them would never actually be read.

**Historical accuracy over convenience.** `OrderItem` stores a snapshot of
the product name, variant name, and unit price at the moment of purchase.
This is deliberate duplication: it means an order placed today still reads
correctly in a year even if the product it references has since been
renamed, repriced, or deleted. Never "join to the live Product table" to
render historical order data.

**Money is `Decimal`, never `Float`, anywhere in the schema.** Floating-point
rounding errors in a price or total are not an acceptable risk in a system
that handles real transactions.

**Variants own price and stock, not products.** A "Silver Ring" and a
"Gold-Plated Ring" are the same `Product` with different `Variant` rows,
because they legitimately have different cost, price, and stock levels —
modeling price/stock at the Product level would have made it impossible to
represent that correctly.

**Every foreign key has a deliberate `onDelete` behavior** — cascade for
data with no independent meaning (a `VariantOption` without its `Variant`
means nothing), `SetNull` where the child record should survive on its own
(an `OrderItem` outlives the `Variant` it referenced, because it has its own
snapshot), and `Restrict` specifically to make it structurally impossible to
hard-delete a customer who has order history. None of this is decorative —
each choice maps to a real "what should happen if someone deletes X"
decision made during the design review, and that document is the record of
*why*, not just *what*.

## 4. Coding conventions

**Prisma Client is a singleton**, instantiated once in `lib/db.ts` using the
standard `globalThis` guard pattern. Next.js's dev-mode hot reload
re-executes modules on every file save; without the guard, each reload
would open a fresh set of database connections that never get closed,
exhausting the connection pool within minutes of active development.

**Server Components by default.** A component only becomes a Client
Component (`"use client"`) when it genuinely needs interactivity (state,
effects, browser APIs) — not by default, and not because it was easier to
reach for `useEffect` than to fetch on the server.

**Validate at the boundary, once.** Every Route Handler that accepts a
request body validates it against a Zod schema from `lib/validation/`
before anything else runs. The same schema is reused by the corresponding
form on the frontend (via `react-hook-form` + `@hookform/resolvers/zod` when
that's introduced in the UI phase), so "what makes a Product valid" is
defined in exactly one place.

**Business logic lives in `services/`, not in components or route
handlers.** A Route Handler's job is: parse, validate, call a service,
respond. If you find yourself writing a multi-step operation (touching more
than one model, or needing a transaction) directly inside a route handler
or a Server Action, stop and move it into `services/` instead.

**Path aliases**: import via `@/` (e.g. `@/lib/db`, `@/services/orders`),
configured in `tsconfig.json` — no relative-path spaghetti (`../../../lib/db`).

**Migrations are append-only.** Once a migration file is committed, it is
never edited. A mistake found later is corrected by a *new* migration, not
by rewriting history — this is what makes the migration folder a reliable,
replayable log rather than a snapshot that quietly lies about what's
actually been applied to production.

## 5. Future extensibility guidelines

These are the seams intentionally left in the design for known phase-2/3
work, so that work is a natural extension rather than a rewrite:

- **True multi-tenancy**: add a tenant-resolution layer (subdomain or
  custom-domain → `storeId` lookup) and a second `Store` row. No model
  changes required — every table is already `storeId`-scoped.
- **Saved customer addresses**: `Order` currently denormalizes the shipping
  address onto itself (correct for phase 1 — one-off guest-style checkout).
  When customer accounts need to save multiple addresses, extract a
  dedicated `Address` model with a `customerId` FK; `Order` gains an
  optional `addressId` and keeps its own denormalized snapshot fields for
  historical orders placed before the change.
- **Coupons**: additive — a `Coupon` model plus a `couponId`/`discountSource`
  reference from `Order`. The `Order.discount` column already exists and
  already stores a value rather than computing one, so coupons plug into an
  existing field rather than requiring a schema change to `Order` itself.
- **Analytics**: deferred deliberately rather than built speculatively — but
  `Order.createdAt` and `Product.featured` are already indexed, which is the
  expensive part to retrofit later. When analytics is built, it queries
  existing tables; it does not need new ones for basic revenue/orders-over-
  time reporting.
- **Reviews / Wishlist**: additive models referencing `Product` and `User`
  — no changes to existing tables required.
- **POS / multi-admin / barcode scanning (phase 3)**: `Variant.barcode`
  already exists for this reason, even though nothing reads it yet. The
  `UserRole` enum already has room for how POS-specific permissions would
  slot in alongside `OWNER`/`ADMIN`/`EDITOR`.

The general rule this list follows: don't build the phase-2/3 feature now,
but don't make a phase-1 decision that would force a breaking migration to
build it later. Where that trade-off came up explicitly during design, it's
documented in [`database-design-review.md`](./database-design-review.md).
