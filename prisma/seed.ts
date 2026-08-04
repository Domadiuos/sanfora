// prisma/seed.ts
//
// Creates the single Store row, its four Settings rows (pre-filled with
// real SANFORA brand info — see BRAND below), and the OWNER account.
// Run via: npm run prisma:seed
//
// Required env vars (see .env.example):
//   SEED_OWNER_EMAIL
//   SEED_OWNER_PASSWORD

import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

// Real, stable brand facts — not per-environment secrets, so hardcoded here
// rather than routed through env vars. Change from the admin Settings screen
// once it exists; re-running the seed won't overwrite an existing row
// (upsert only creates on first run).
const BRAND = {
  supportEmail: "official.safora@gmail.com",
  instagramUrl: "https://www.instagram.com/sanfora.eg",
  tiktokUrl: "https://www.tiktok.com/@sanfora.eg",
  // WhatsApp number as given: 01552580004 (local Egyptian format).
  // Normalized to international format (+20, no leading 0) — required for
  // wa.me / WhatsApp deep links to work correctly.
  whatsappNumber: "+201552580004",
};

async function main() {
  const ownerEmail = requireEnv("SEED_OWNER_EMAIL");
  const ownerPassword = requireEnv("SEED_OWNER_PASSWORD");

  const store = await prisma.store.upsert({
    where: { slug: "sanfora" },
    update: {},
    create: {
      name: "SANFORA",
      slug: "sanfora",
      currency: "EGP",
      phone: BRAND.whatsappNumber,
    },
  });

  await prisma.generalSettings.upsert({
    where: { storeId: store.id },
    update: {},
    create: {
      storeId: store.id,
      storeName: "SANFORA",
      supportEmail: BRAND.supportEmail,
      instagramUrl: BRAND.instagramUrl,
      tiktokUrl: BRAND.tiktokUrl,
      whatsappLink: `https://wa.me/${BRAND.whatsappNumber.replace("+", "")}`,
    },
  });

  await prisma.seoSettings.upsert({
    where: { storeId: store.id },
    update: {},
    create: {
      storeId: store.id,
      metaTitle: "SANFORA — Timeless Accessories",
      metaDescription: "Minimal stainless steel accessories. Designed with intention. Made to stay.",
    },
  });

  await prisma.shippingSettings.upsert({
    where: { storeId: store.id },
    update: {},
    create: {
      storeId: store.id,
      flatRate: 0, // set the real flat rate from the admin Settings screen once it exists
    },
  });

  await prisma.whatsappSettings.upsert({
    where: { storeId: store.id },
    update: {},
    create: {
      storeId: store.id,
      phoneNumber: BRAND.whatsappNumber,
      isEnabled: true,
    },
  });

  const passwordHash = await argon2.hash(ownerPassword);

  await prisma.user.upsert({
    where: {
      storeId_email: {
        storeId: store.id,
        email: ownerEmail,
      },
    },
    update: {},
    create: {
      storeId: store.id,
      email: ownerEmail,
      passwordHash,
      name: "SANFORA Owner",
      role: "OWNER",
    },
  });

  console.log(`Seed complete. Store: ${store.name} (${store.id})`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
