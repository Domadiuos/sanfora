<!-- SANFORA project overview -->

<div align="center">

# SANFORA

### A commerce platform for a modern accessories brand.

A customer-facing storefront and an administrative workspace for managing products, inventory, orders, media, and store settings.

[**Visit SANFORA**](https://sanfora.eg)
·
[**Explore the repository**](https://github.com/Domadiuos/sanfora)

<br/>

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Storage-3FCF8E?logo=supabase&logoColor=white)

</div>

---

## Overview

SANFORA is a storefront and admin CMS for a stainless-steel accessories brand. The platform is designed to support the day-to-day flow of an online store: presenting a product catalog, maintaining inventory, managing orders, and giving the store owner a dedicated place to manage operational data.

The current implementation is **single-store**. Its data model is designed with a `storeId` boundary across the main business entities, leaving a path toward supporting additional stores without presenting multi-store operation as an already shipped feature.

## Product areas

| Area | Purpose |
| --- | --- |
| **Storefront** | Customer-facing product discovery and shopping experience |
| **Catalog** | Products, categories, variants, and product media |
| **Inventory** | Stock-related data and inventory adjustments |
| **Orders** | Order records, line-item snapshots, and status history |
| **Admin CMS** | Workspace for managing products, orders, customers, media, and settings |
| **Store settings** | General, SEO, shipping, and WhatsApp configuration |

## Technical approach

The project uses a single Next.js application rather than a separately deployed frontend and backend. The App Router handles page composition and Route Handlers provide the API surface. Business rules are intended to live in service modules, while Zod validation schemas are shared between form and API boundaries.

### Technology stack

| Technology | Role |
| --- | --- |
| Next.js 15 App Router | Storefront, admin application, and server-side route handlers |
| React 19 | UI composition |
| TypeScript (strict) | Application types and safer data handling |
| Tailwind CSS | Styling and layout |
| shadcn/ui | Reusable admin interface primitives |
| Prisma | Typed database access and schema migrations |
| PostgreSQL (Supabase) | Relational data storage |
| Supabase Storage | Product and media asset storage |
| Better Auth | Authentication |
| Zod | Shared input validation |
| Vercel | Deployment target |

## Architecture at a glance

```mermaid
flowchart TD
    Customer["Customer"] --> Storefront["Next.js Storefront"]
    Admin["Store administrator"] --> CMS["Admin CMS"]
    Storefront --> Routes["Next.js Route Handlers"]
    CMS --> Routes
    Routes --> Validation["Shared Zod schemas"]
    Routes --> Services["Business services"]
    Services --> Prisma["Prisma Client"]
    Prisma --> DB[("PostgreSQL")]
    Services --> Storage["Supabase Storage"]
    Services --> WhatsApp["WhatsApp order notification"]
```

The intended separation of responsibilities is:

- `app/` — routing, server/client composition, and route handlers.
- `services/` — business operations such as order creation and inventory changes.
- `lib/validation/` — reusable Zod schemas shared by forms and API routes.
- `prisma/` — the database schema, migrations, and seed data.

This keeps business rules from being duplicated across UI forms and API handlers.

## Data model highlights

The Prisma schema captures several commerce-specific decisions:

- Store-scoped catalog and operational records, with slugs unique within a store rather than globally.
- Product variants and inventory-related records as distinct parts of the catalog model.
- Order items retain a snapshot of the product name and price at purchase time, so later catalog edits do not rewrite order history.
- Financial order records use explicit cancellation status rather than soft deletion.
- Foreign-key deletion behavior is chosen to preserve important order history.

These are schema design choices; they should not be read as a claim that every planned business workflow is complete.

## Repository structure

```text
sanfora/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
└── src/
    ├── app/
    │   ├── (storefront)/
    │   ├── (admin)/
    │   └── api/
    ├── components/
    │   ├── ui/
    │   ├── storefront/
    │   └── admin/
    ├── lib/
    │   ├── db.ts
    │   ├── auth.ts
    │   └── validation/
    ├── services/
    └── config/
```

## Local development

### Requirements

- Node.js 20 or later
- npm
- A PostgreSQL database and the required environment variables

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

The development server runs at [http://localhost:3000](http://localhost:3000).

### Database workflow

After configuring `DATABASE_URL`, the Prisma schema is the source of truth for the data model.

```bash
npm run prisma:generate
npm run prisma:migrate:dev
npm run prisma:studio
```

Before opening a pull request, the repository defines these checks:

```bash
npm run typecheck
npm run lint
npm run format:check
```

See the scripts in `package.json` and configure the required environment variables before running database or deployment commands.

## Current scope

The repository describes a single-store implementation with a data model prepared for possible future expansion. Multi-store operation should not be assumed to be active. Similarly, the presence of schema models or configuration for a capability does not by itself establish that its complete customer-facing or administrative workflow is finished.

## Project

- **Brand:** [SANFORA](https://sanfora.eg)
- **Repository:** [Domadiuos/sanfora](https://github.com/Domadiuos/sanfora)
- **Application:** Next.js, TypeScript, PostgreSQL, Prisma

---

<div align="center">

**SANFORA** · Storefront and commerce operations in one application.

</div>
