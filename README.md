# Cadence

Two-sided instrumental beat licensing marketplace connecting independent music producers and recording artists with direct-to-S3 master delivery, Stripe Connect v2 split payouts, atomic exclusive licensing locks, automated PDF contracts, and Gemini-powered plain-English license breakdowns.

- **Live Frontend (Vercel):** https://cadence-gamma-cyan.vercel.app
- **Live API Health (Render):** https://cadence-1gyk.onrender.com/api/health

---

## System Architecture

```mermaid
flowchart LR
    Artist["Artist / Producer Browser<br/>Next.js 16 (Vercel)"] -->|HttpOnly JWT Cookie + REST| API["Express API (Render)"]
    Artist -->|Presigned PUT <= 500 MB<br/>Expiring GET 900s| S3["AWS S3 Private Bucket<br/>(us-east-2)"]
    API -->|Prisma ORM| DB["PostgreSQL 17<br/>(Neon)"]
    API -->|Presign + Contract Upload| S3
    API -->|Checkout Session + 10% Split<br/>Accounts v2 Onboarding| Stripe["Stripe Connect v2<br/>& Checkout"]
    Stripe -->|Raw-Body Signed Webhook| API
    API -->|DB-Grounded Prompt| Gemini["Google Gemini API"]
```

---

## Key Engineering Highlights

- **Zero-Proxy Direct-to-S3 Media Pipeline (`server/src/lib/s3.ts`, `server/src/routes/uploads.routes.ts`):** Express validates MIME types and size ceilings (up to **500 MB** for trackout stems ZIPs) and issues **120-second presigned `PUT` URLs** directly to a private AWS S3 bucket, keeping heavy audio buffers off the Node server.
- **File-Gated License Tiers (`server/src/lib/beats.ts`):** Available tiers (`MP3_LEASE`, `WAV_LEASE`, `STEMS_LEASE`, `EXCLUSIVE`) unlock dynamically based on which deliverable files the producer actually uploaded, and post-purchase `/api/orders/:id/downloads` issues **900-second presigned `GET` URLs** strictly scoped to the purchased tier.
- **Stripe Connect v2 Express Split Payouts (`server/src/routes/connect.routes.ts`, `server/src/routes/orders.routes.ts`):** Producers onboard via Stripe Accounts v2 (`dashboard: "express"`, `losses_collector: "stripe"`, `stripe_transfers`). Verified `charges_enabled && payouts_enabled` state unlocks Checkout destination charges (`transfer_data.destination` + integer basis-point `application_fee_amount` for 90% producer / 10% platform splits).
- **Idempotent Webhooks & Atomic Exclusive Lock (`server/src/routes/webhooks.routes.ts`):** Express mounts `express.raw({ type: "application/json" })` before JSON parsing for Stripe signature verification. Unique `stripe_session_id` / `contracts.order_id` constraints prevent duplicate fulfillment, and exclusive purchases run `tx.beat.updateMany({ where: { id, status: { not: "SOLD_EXCLUSIVE" } }, data: { status: "SOLD_EXCLUSIVE" } })` inside a PostgreSQL transaction to prevent double-selling under race conditions.
- **Automated PDF Contracts & Gemini AI Explainer (`server/src/lib/contracts.ts`, `server/src/lib/ai.ts`):** Completed orders generate a PDFKit contract uploaded to `contracts/<orderId>.pdf` in private S3, conditionally injecting a *"Subject to Prior Non-Exclusive Licenses"* clause when an Exclusive beat has active non-exclusive leases. Pre-checkout, `POST /api/ai/explain-license` explains exact tier permissions grounded in live PostgreSQL records.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, GSAP |
| Backend | Node.js, Express 5, TypeScript, Zod, JWT (`HttpOnly` cookies), `bcrypt`, `pdfkit` |
| Database | PostgreSQL 17 (Neon in production), Prisma ORM |
| Storage & Cloud | AWS S3 (`@aws-sdk/client-s3`), Vercel, Render |
| Payments & AI | Stripe Connect v2 + Checkout + Webhooks, Google Gemini (`@google/genai`) |
| Testing | Vitest + Supertest (20 unit & API integration tests), Playwright (5 Chromium E2E tests) |

---

## Database Schema

1. **`users`** — `PRODUCER` / `ARTIST` role, `legal_name` (used on contracts), `stripe_account_id`, `stripe_onboarded`.
2. **`beats`** — Producer reference, BPM, musical key, genre, status (`DRAFT`, `PUBLISHED`, `SOLD_EXCLUSIVE`), and S3 object keys.
3. **`license_tiers`** — Per-beat pricing (`price_cents` integer), stream cap, term years, and enablement flags.
4. **`orders`** — Links buyer, beat, and tier with unique `stripe_session_id`, `status`, and computed `license_expires_at`.
5. **`contracts`** — 1-to-1 with `orders`, storing private `pdf_s3_key` and `has_prior_active_leases`.

---

## Local Development & Verification

### 1. Backend (`server/`)
```bash
cd server
npm install
npx prisma migrate dev
npm run seed      # Optional: seeds 12 playable sample beats across genres
npm run dev
```

### 2. Frontend (`client/`)
```bash
cd client
npm install
npm run dev
```

### 3. Automated Test Suites
```bash
# Backend unit & Supertest API integration tests (20 tests)
npm --prefix server test

# Frontend Playwright Chromium E2E suite (5 end-to-end flows)
npm --prefix client run test:e2e
```
