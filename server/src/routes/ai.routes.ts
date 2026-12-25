import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { explainLicenseTier } from "../lib/ai";
import { prisma } from "../lib/prisma";
import { AppError } from "../middleware/errorHandler";

export const aiRouter = Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Too many AI explanation requests. Please wait a few minutes.",
    },
  },
});

const explainLicenseSchema = z.object({
  beatId: z.string().uuid("Invalid beatId"),
  licenseTierId: z.string().uuid("Invalid licenseTierId"),
});

aiRouter.post("/explain-license", aiLimiter, async (req, res, next) => {
  try {
    const { beatId, licenseTierId } = explainLicenseSchema.parse(req.body);

    const beat = await prisma.beat.findUnique({
      where: { id: beatId },
      include: {
        producer: { select: { displayName: true } },
        licenseTiers: true,
      },
    });

    if (!beat || beat.status === "DRAFT") {
      throw new AppError(404, "BEAT_NOT_FOUND", "Beat not found");
    }

    const tier = beat.licenseTiers.find((t) => t.id === licenseTierId);
    if (!tier || !tier.isEnabled) {
      throw new AppError(400, "INVALID_TIER", "Selected license tier is unavailable");
    }

    let hasPriorActiveLeases = false;
    if (tier.tierType === "EXCLUSIVE") {
      const now = new Date();
      const priorCount = await prisma.order.count({
        where: {
          beatId: beat.id,
          status: "COMPLETED",
          licenseTier: { tierType: { not: "EXCLUSIVE" } },
          OR: [{ licenseExpiresAt: null }, { licenseExpiresAt: { gt: now } }],
        },
      });
      hasPriorActiveLeases = priorCount > 0;
    }

    const isWavOrHigher =
      tier.tierType === "WAV_LEASE" ||
      tier.tierType === "STEMS_LEASE" ||
      tier.tierType === "EXCLUSIVE";
    const isStemsOrExclusive =
      tier.tierType === "STEMS_LEASE" || tier.tierType === "EXCLUSIVE";

    const explanation = await explainLicenseTier({
      beatTitle: beat.title,
      producerName: beat.producer.displayName,
      tierType: tier.tierType,
      priceCents: tier.priceCents,
      streamLimit: tier.streamLimit,
      termYears: tier.termYears,
      hasUntaggedMp3: Boolean(beat.untaggedMp3Key),
      hasUntaggedWav: Boolean(beat.untaggedWavKey) && isWavOrHigher,
      hasStemsZip: Boolean(beat.stemsZipKey) && isStemsOrExclusive,
      hasPriorActiveLeases,
    });

    res.status(200).json({
      explanation,
      disclaimer: "AI summary for convenience; your generated PDF license contract governs.",
    });
  } catch (err) {
    next(err);
  }
});
