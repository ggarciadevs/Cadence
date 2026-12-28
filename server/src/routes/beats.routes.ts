import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { AUTH_COOKIE_NAME, verifyAuthToken } from "../lib/auth";
import {
  serializeBeatForClient,
  validateBeatFileKeys,
  validateTiersAgainstFiles,
} from "../lib/beats";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";

export const beatsRouter = Router();

const tierSchema = z.object({
  tierType: z.enum(["MP3_LEASE", "WAV_LEASE", "STEMS_LEASE", "EXCLUSIVE"]),
  priceCents: z.number().int().min(100, "Price must be at least $1.00 (100 cents)").max(10_000_000),
  streamLimit: z.number().int().positive().nullable().optional(),
  termYears: z.number().int().positive().nullable().optional(),
  isEnabled: z.boolean(),
});

const createBeatSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(100),
  bpm: z.number().int().min(40).max(260),
  musicalKey: z.string().trim().min(1).max(30),
  genre: z.string().trim().min(1).max(40),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
  coverArtKey: z.string().min(1),
  previewMp3Key: z.string().min(1),
  untaggedMp3Key: z.string().min(1).nullable().optional(),
  untaggedWavKey: z.string().min(1).nullable().optional(),
  stemsZipKey: z.string().min(1).nullable().optional(),
  tiers: z.array(tierSchema).min(1, "Provide at least one license tier"),
});

const listBeatsQuerySchema = z.object({
  search: z.string().trim().optional(),
  genre: z.string().trim().optional(),
  musicalKey: z.string().trim().optional(),
  minBpm: z.coerce.number().int().min(40).max(260).optional(),
  maxBpm: z.coerce.number().int().min(40).max(260).optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(["DRAFT", "PUBLISHED"]),
});

beatsRouter.post(
  "/",
  requireAuth,
  requireRole("PRODUCER"),
  async (req, res, next) => {
    try {
      const input = createBeatSchema.parse(req.body);
      const producerId = req.user!.id;

      const files = {
        coverArtKey: input.coverArtKey,
        previewMp3Key: input.previewMp3Key,
        untaggedMp3Key: input.untaggedMp3Key ?? null,
        untaggedWavKey: input.untaggedWavKey ?? null,
        stemsZipKey: input.stemsZipKey ?? null,
      };

      validateBeatFileKeys(producerId, files);
      validateTiersAgainstFiles(files, input.tiers, input.status);

      const createdBeat = await prisma.$transaction(async (tx) => {
        return tx.beat.create({
          data: {
            producerId,
            title: input.title,
            bpm: input.bpm,
            musicalKey: input.musicalKey,
            genre: input.genre,
            status: input.status,
            coverArtKey: files.coverArtKey,
            previewMp3Key: files.previewMp3Key,
            untaggedMp3Key: files.untaggedMp3Key,
            untaggedWavKey: files.untaggedWavKey,
            stemsZipKey: files.stemsZipKey,
            licenseTiers: {
              create: input.tiers.map((tier) => ({
                tierType: tier.tierType,
                priceCents: tier.priceCents,
                streamLimit: tier.streamLimit ?? null,
                termYears: tier.termYears ?? null,
                isEnabled: tier.isEnabled,
              })),
            },
          },
          include: {
            producer: { select: { id: true, displayName: true, stripeOnboarded: true } },
            licenseTiers: true,
          },
        });
      });

      const serialized = await serializeBeatForClient(createdBeat);
      res.status(201).json({ beat: serialized });
    } catch (err) {
      next(err);
    }
  },
);

beatsRouter.get("/", async (req, res, next) => {
  try {
    const query = listBeatsQuerySchema.parse(req.query);

    const where: Prisma.BeatWhereInput = {
      status: { in: ["PUBLISHED", "SOLD_EXCLUSIVE"] },
    };

    if (query.genre) {
      where.genre = { equals: query.genre, mode: "insensitive" };
    }
    if (query.musicalKey) {
      where.musicalKey = { equals: query.musicalKey, mode: "insensitive" };
    }
    if (query.minBpm !== undefined || query.maxBpm !== undefined) {
      where.bpm = {
        ...(query.minBpm !== undefined ? { gte: query.minBpm } : {}),
        ...(query.maxBpm !== undefined ? { lte: query.maxBpm } : {}),
      };
    }
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: "insensitive" } },
        { producer: { displayName: { contains: query.search, mode: "insensitive" } } },
      ];
    }

    const beats = await prisma.beat.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        producer: { select: { id: true, displayName: true, stripeOnboarded: true } },
        licenseTiers: { where: { isEnabled: true } },
      },
    });

    const serialized = await Promise.all(beats.map(serializeBeatForClient));
    res.status(200).json({ beats: serialized });
  } catch (err) {
    next(err);
  }
});

// Registered before /:id so Express doesn't match "mine" as a beat ID.
beatsRouter.get(
  "/mine",
  requireAuth,
  requireRole("PRODUCER"),
  async (req, res, next) => {
    try {
      const beats = await prisma.beat.findMany({
        where: { producerId: req.user!.id },
        orderBy: { createdAt: "desc" },
        include: {
          producer: { select: { id: true, displayName: true, stripeOnboarded: true } },
          licenseTiers: true,
        },
      });

      const serialized = await Promise.all(beats.map(serializeBeatForClient));
      res.status(200).json({ beats: serialized });
    } catch (err) {
      next(err);
    }
  },
);

beatsRouter.get("/:id", async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);

    const beat = await prisma.beat.findUnique({
      where: { id },
      include: {
        producer: { select: { id: true, displayName: true, stripeOnboarded: true } },
        licenseTiers: true,
      },
    });

    if (!beat) {
      throw new AppError(404, "BEAT_NOT_FOUND", "Beat not found");
    }

    if (beat.status === "DRAFT") {
      const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
      let requesterId: string | null = null;
      if (token) {
        try {
          requesterId = verifyAuthToken(token).sub;
        } catch {
          requesterId = null;
        }
      }
      if (requesterId !== beat.producerId) {
        throw new AppError(404, "BEAT_NOT_FOUND", "Beat not found");
      }
    }

    const serialized = await serializeBeatForClient(beat);
    res.status(200).json({ beat: serialized });
  } catch (err) {
    next(err);
  }
});

beatsRouter.patch(
  "/:id/status",
  requireAuth,
  requireRole("PRODUCER"),
  async (req, res, next) => {
    try {
      const id = z.string().uuid().parse(req.params.id);
      const { status } = updateStatusSchema.parse(req.body);

      const beat = await prisma.beat.findUnique({
        where: { id },
        include: {
          producer: { select: { id: true, displayName: true, stripeOnboarded: true } },
          licenseTiers: true,
        },
      });

      if (!beat) {
        throw new AppError(404, "BEAT_NOT_FOUND", "Beat not found");
      }

      if (beat.producerId !== req.user!.id) {
        throw new AppError(403, "FORBIDDEN", "You can only update your own beats");
      }

      if (beat.status === "SOLD_EXCLUSIVE") {
        throw new AppError(
          409,
          "BEAT_SOLD_EXCLUSIVE",
          "Cannot change status of a beat sold exclusively",
        );
      }

      if (status === "PUBLISHED" && !beat.licenseTiers.some((t) => t.isEnabled)) {
        throw new AppError(
          400,
          "NO_ENABLED_TIERS",
          "Enable at least one license tier before publishing",
        );
      }

      const updated = await prisma.beat.update({
        where: { id },
        data: { status },
        include: {
          producer: { select: { id: true, displayName: true, stripeOnboarded: true } },
          licenseTiers: true,
        },
      });

      const serialized = await serializeBeatForClient(updated);
      res.status(200).json({ beat: serialized });
    } catch (err) {
      next(err);
    }
  },
);
