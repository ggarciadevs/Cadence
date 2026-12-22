import { Router } from "express";
import { z } from "zod";
import { createPresignedUploadUrl } from "../lib/s3";
import { requireAuth, requireRole } from "../middleware/auth";

export const uploadsRouter = Router();

const presignSchema = z.object({
  slot: z.enum(["coverArt", "previewMp3", "untaggedMp3", "untaggedWav", "stemsZip"]),
  contentType: z.string().trim().min(1, "contentType is required"),
  fileSize: z.number().int().positive("fileSize must be a positive integer"),
});

uploadsRouter.post(
  "/presign",
  requireAuth,
  requireRole("PRODUCER"),
  async (req, res, next) => {
    try {
      const input = presignSchema.parse(req.body);
      const result = await createPresignedUploadUrl({
        producerId: req.user!.id,
        slot: input.slot,
        contentType: input.contentType,
        fileSize: input.fileSize,
      });

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },
);
