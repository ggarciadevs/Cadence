-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('PRODUCER', 'ARTIST');

-- CreateEnum
CREATE TYPE "BeatStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'SOLD_EXCLUSIVE');

-- CreateEnum
CREATE TYPE "LicenseTierType" AS ENUM ('MP3_LEASE', 'WAV_LEASE', 'STEMS_LEASE', 'EXCLUSIVE');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "display_name" TEXT NOT NULL,
    "legal_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "beats" (
    "id" TEXT NOT NULL,
    "producer_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "bpm" INTEGER NOT NULL,
    "musical_key" TEXT NOT NULL,
    "genre" TEXT NOT NULL,
    "status" "BeatStatus" NOT NULL DEFAULT 'DRAFT',
    "cover_art_key" TEXT NOT NULL,
    "preview_mp3_key" TEXT NOT NULL,
    "untagged_mp3_key" TEXT,
    "untagged_wav_key" TEXT,
    "stems_zip_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "beats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "license_tiers" (
    "id" TEXT NOT NULL,
    "beat_id" TEXT NOT NULL,
    "tier_type" "LicenseTierType" NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "stream_limit" INTEGER,
    "term_years" INTEGER,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "license_tiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "buyer_id" TEXT NOT NULL,
    "beat_id" TEXT NOT NULL,
    "license_tier_id" TEXT NOT NULL,
    "stripe_session_id" TEXT NOT NULL,
    "amount_paid_cents" INTEGER NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "license_expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contracts" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "pdf_s3_key" TEXT NOT NULL,
    "has_prior_active_leases" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "beats_producer_id_idx" ON "beats"("producer_id");

-- CreateIndex
CREATE INDEX "beats_status_genre_bpm_idx" ON "beats"("status", "genre", "bpm");

-- CreateIndex
CREATE UNIQUE INDEX "license_tiers_beat_id_tier_type_key" ON "license_tiers"("beat_id", "tier_type");

-- CreateIndex
CREATE UNIQUE INDEX "orders_stripe_session_id_key" ON "orders"("stripe_session_id");

-- CreateIndex
CREATE INDEX "orders_buyer_id_idx" ON "orders"("buyer_id");

-- CreateIndex
CREATE INDEX "orders_beat_id_status_idx" ON "orders"("beat_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "contracts_order_id_key" ON "contracts"("order_id");

-- AddForeignKey
ALTER TABLE "beats" ADD CONSTRAINT "beats_producer_id_fkey" FOREIGN KEY ("producer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "license_tiers" ADD CONSTRAINT "license_tiers_beat_id_fkey" FOREIGN KEY ("beat_id") REFERENCES "beats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_beat_id_fkey" FOREIGN KEY ("beat_id") REFERENCES "beats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_license_tier_id_fkey" FOREIGN KEY ("license_tier_id") REFERENCES "license_tiers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
