import { Router } from "express";
import type { LicenseTierType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { createPresignedReadUrl } from "../lib/s3";
import { calculateFeeBreakdown, getStripeClient, resolveClientBaseUrl } from "../lib/stripe";
import { requireAuth, requireRole } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";

export const ordersRouter = Router();

const checkoutSchema = z.object({
  beatId: z.string().uuid("Invalid beatId"),
  licenseTierId: z.string().uuid("Invalid licenseTierId"),
});

const TIER_DISPLAY_NAMES: Record<LicenseTierType, string> = {
  MP3_LEASE: "MP3 Lease",
  WAV_LEASE: "WAV Lease",
  STEMS_LEASE: "Trackout Stems Lease",
  EXCLUSIVE: "Exclusive Rights",
};

ordersRouter.post(
  "/checkout",
  requireAuth,
  requireRole("ARTIST"),
  async (req, res, next) => {
    try {
      const { beatId, licenseTierId } = checkoutSchema.parse(req.body);
      const buyer = req.user!;

      const beat = await prisma.beat.findUnique({
        where: { id: beatId },
        include: {
          producer: {
            select: {
              id: true,
              displayName: true,
              stripeAccountId: true,
              stripeOnboarded: true,
            },
          },
          licenseTiers: true,
        },
      });

      if (!beat || beat.status === "DRAFT") {
        throw new AppError(404, "BEAT_NOT_FOUND", "Beat not found");
      }

      if (beat.status === "SOLD_EXCLUSIVE") {
        throw new AppError(
          409,
          "BEAT_SOLD_EXCLUSIVE",
          "This beat has been sold exclusively and is no longer available for purchase",
        );
      }

      if (beat.producerId === buyer.id) {
        throw new AppError(400, "SELF_PURCHASE", "Producers cannot purchase their own beats");
      }

      if (!beat.producer.stripeAccountId || !beat.producer.stripeOnboarded) {
        throw new AppError(
          409,
          "PRODUCER_PAYOUTS_NOT_CONFIGURED",
          "This producer has not completed Stripe payout setup yet.",
        );
      }

      const tier = beat.licenseTiers.find((t) => t.id === licenseTierId);
      if (!tier || !tier.isEnabled) {
        throw new AppError(400, "INVALID_TIER", "Selected license tier is unavailable");
      }

      const stripe = getStripeClient();
      const clientOrigin = resolveClientBaseUrl(req.headers.origin);
      const { platformFeeCents } = calculateFeeBreakdown(tier.priceCents);

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: buyer.email,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: tier.priceCents,
              product_data: {
                name: `${beat.title} — ${TIER_DISPLAY_NAMES[tier.tierType]}`,
                description: `Producer: ${beat.producer.displayName} · ${beat.bpm} BPM · ${beat.musicalKey}`,
              },
            },
          },
        ],
        payment_intent_data: {
          application_fee_amount: platformFeeCents,
          transfer_data: {
            destination: beat.producer.stripeAccountId,
          },
        },
        metadata: {
          beatId: beat.id,
          licenseTierId: tier.id,
          buyerId: buyer.id,
          tierType: tier.tierType,
        },
        success_url: `${clientOrigin}/library?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${clientOrigin}/catalog?checkout=canceled`,
      });

      if (!session.url) {
        throw new AppError(502, "STRIPE_SESSION_ERROR", "Stripe did not return a checkout URL");
      }

      const order = await prisma.order.create({
        data: {
          buyerId: buyer.id,
          beatId: beat.id,
          licenseTierId: tier.id,
          stripeSessionId: session.id,
          amountPaidCents: tier.priceCents,
          status: "PENDING",
        },
      });

      res.status(201).json({
        checkoutUrl: session.url,
        orderId: order.id,
      });
    } catch (err) {
      next(err);
    }
  },
);

ordersRouter.get("/mine", requireAuth, async (req, res, next) => {
  try {
    const now = new Date();
    const orders = await prisma.order.findMany({
      where: {
        buyerId: req.user!.id,
        status: "COMPLETED",
      },
      orderBy: { createdAt: "desc" },
      include: {
        beat: {
          select: {
            id: true,
            title: true,
            bpm: true,
            musicalKey: true,
            genre: true,
            status: true,
            coverArtKey: true,
            untaggedMp3Key: true,
            untaggedWavKey: true,
            stemsZipKey: true,
            producer: { select: { id: true, displayName: true } },
          },
        },
        licenseTier: {
          select: {
            id: true,
            tierType: true,
            streamLimit: true,
            termYears: true,
          },
        },
        contract: {
          select: {
            id: true,
            hasPriorActiveLeases: true,
            createdAt: true,
          },
        },
      },
    });

    const serialized = await Promise.all(
      orders.map(async (order) => ({
        id: order.id,
        amountPaidCents: order.amountPaidCents,
        status: order.status,
        licenseExpiresAt: order.licenseExpiresAt,
        isExpired: Boolean(order.licenseExpiresAt && order.licenseExpiresAt <= now),
        createdAt: order.createdAt,
        beat: {
          id: order.beat.id,
          title: order.beat.title,
          bpm: order.beat.bpm,
          musicalKey: order.beat.musicalKey,
          genre: order.beat.genre,
          status: order.beat.status,
          coverArtUrl: await createPresignedReadUrl(order.beat.coverArtKey),
          producer: order.beat.producer,
          availableFiles: {
            hasUntaggedMp3: Boolean(order.beat.untaggedMp3Key),
            hasUntaggedWav: Boolean(order.beat.untaggedWavKey),
            hasStemsZip: Boolean(order.beat.stemsZipKey),
          },
        },
        licenseTier: order.licenseTier,
        contract: order.contract,
      })),
    );

    res.status(200).json({ orders: serialized });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get(
  "/sales",
  requireAuth,
  requireRole("PRODUCER"),
  async (req, res, next) => {
    try {
      const orders = await prisma.order.findMany({
        where: {
          status: "COMPLETED",
          beat: { producerId: req.user!.id },
        },
        orderBy: { createdAt: "desc" },
        include: {
          beat: { select: { id: true, title: true } },
          buyer: { select: { id: true, displayName: true } },
          licenseTier: { select: { id: true, tierType: true } },
        },
      });

      let totalGrossCents = 0;
      let totalPlatformFeeCents = 0;
      let totalNetPayoutCents = 0;

      const sales = orders.map((order) => {
        const breakdown = calculateFeeBreakdown(order.amountPaidCents);
        totalGrossCents += breakdown.grossCents;
        totalPlatformFeeCents += breakdown.platformFeeCents;
        totalNetPayoutCents += breakdown.producerNetCents;

        return {
          id: order.id,
          createdAt: order.createdAt,
          amountPaidCents: breakdown.grossCents,
          platformFeeCents: breakdown.platformFeeCents,
          netPayoutCents: breakdown.producerNetCents,
          beat: order.beat,
          buyer: order.buyer,
          licenseTier: order.licenseTier,
        };
      });

      res.status(200).json({
        summary: {
          salesCount: sales.length,
          totalGrossCents,
          totalPlatformFeeCents,
          totalNetPayoutCents,
        },
        sales,
      });
    } catch (err) {
      next(err);
    }
  },
);

ordersRouter.get("/:id/downloads", requireAuth, async (req, res, next) => {
  try {
    const orderId = z.string().uuid().parse(req.params.id);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        beat: true,
        licenseTier: true,
        contract: true,
      },
    });

    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    if (order.buyerId !== req.user!.id) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this order");
    }

    if (order.status !== "COMPLETED") {
      throw new AppError(409, "ORDER_NOT_COMPLETED", "Order payment is not completed");
    }

    if (order.licenseExpiresAt && order.licenseExpiresAt <= new Date()) {
      throw new AppError(
        403,
        "LICENSE_EXPIRED",
        "Your non-exclusive license term has expired",
      );
    }

    const tierType = order.licenseTier.tierType;
    const allowMp3 = Boolean(order.beat.untaggedMp3Key);
    const allowWav =
      Boolean(order.beat.untaggedWavKey) &&
      (tierType === "WAV_LEASE" || tierType === "STEMS_LEASE" || tierType === "EXCLUSIVE");
    const allowStems =
      Boolean(order.beat.stemsZipKey) &&
      (tierType === "STEMS_LEASE" || tierType === "EXCLUSIVE");

    const [contractPdfUrl, untaggedMp3Url, untaggedWavUrl, stemsZipUrl] = await Promise.all([
      order.contract ? createPresignedReadUrl(order.contract.pdfS3Key) : Promise.resolve(null),
      allowMp3 && order.beat.untaggedMp3Key
        ? createPresignedReadUrl(order.beat.untaggedMp3Key)
        : Promise.resolve(null),
      allowWav && order.beat.untaggedWavKey
        ? createPresignedReadUrl(order.beat.untaggedWavKey)
        : Promise.resolve(null),
      allowStems && order.beat.stemsZipKey
        ? createPresignedReadUrl(order.beat.stemsZipKey)
        : Promise.resolve(null),
    ]);

    res.status(200).json({
      downloads: {
        contractPdfUrl,
        untaggedMp3Url,
        untaggedWavUrl,
        stemsZipUrl,
      },
    });
  } catch (err) {
    next(err);
  }
});
