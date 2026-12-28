import type { Beat, LicenseTier, LicenseTierType, User } from "@prisma/client";
import type { UploadSlot } from "./s3";
import { createPresignedReadUrl } from "./s3";
import { AppError } from "../middleware/errorHandler";

export interface BeatFilesInput {
  coverArtKey: string;
  previewMp3Key: string;
  untaggedMp3Key?: string | null;
  untaggedWavKey?: string | null;
  stemsZipKey?: string | null;
}

export interface TierInput {
  tierType: LicenseTierType;
  priceCents: number;
  streamLimit?: number | null;
  termYears?: number | null;
  isEnabled: boolean;
}

type BeatWithRelations = Beat & {
  producer: Pick<User, "id" | "displayName" | "stripeOnboarded">;
  licenseTiers: LicenseTier[];
};

const EXPECTED_SLOT_KEYS: Array<{ field: keyof BeatFilesInput; slot: UploadSlot }> = [
  { field: "coverArtKey", slot: "coverArt" },
  { field: "previewMp3Key", slot: "previewMp3" },
  { field: "untaggedMp3Key", slot: "untaggedMp3" },
  { field: "untaggedWavKey", slot: "untaggedWav" },
  { field: "stemsZipKey", slot: "stemsZip" },
];

export function validateBeatFileKeys(producerId: string, files: BeatFilesInput): void {
  for (const { field, slot } of EXPECTED_SLOT_KEYS) {
    const key = files[field];
    if (!key) continue;

    const expectedPrefix = `beats/${producerId}/${slot}/`;
    if (!key.startsWith(expectedPrefix) || key.includes("..")) {
      throw new AppError(
        400,
        "INVALID_S3_KEY",
        `Invalid S3 key for ${field}; file must belong to your ${slot} uploads`,
      );
    }
  }

  if (!files.untaggedMp3Key && !files.untaggedWavKey) {
    throw new AppError(
      400,
      "MISSING_DELIVERABLE",
      "At least one deliverable audio file (untagged MP3 or untagged WAV) is required",
    );
  }
}

export function getUnlockedTiers(files: BeatFilesInput): Record<LicenseTierType, boolean> {
  const hasAnyDeliverable = Boolean(files.untaggedMp3Key || files.untaggedWavKey);
  return {
    MP3_LEASE: Boolean(files.untaggedMp3Key),
    WAV_LEASE: Boolean(files.untaggedWavKey),
    STEMS_LEASE: Boolean(files.stemsZipKey),
    EXCLUSIVE: hasAnyDeliverable,
  };
}

export function validateTiersAgainstFiles(
  files: BeatFilesInput,
  tiers: TierInput[],
  status: "DRAFT" | "PUBLISHED",
): void {
  const unlocked = getUnlockedTiers(files);
  const seen = new Set<LicenseTierType>();
  let enabledCount = 0;

  for (const tier of tiers) {
    if (seen.has(tier.tierType)) {
      throw new AppError(400, "DUPLICATE_TIER", `Duplicate license tier: ${tier.tierType}`);
    }
    seen.add(tier.tierType);

    if (tier.isEnabled) {
      if (!unlocked[tier.tierType]) {
        throw new AppError(
          400,
          "TIER_LOCKED",
          `Cannot enable ${tier.tierType} without uploading the required audio file`,
        );
      }
      enabledCount += 1;
    }
  }

  if (status === "PUBLISHED" && enabledCount === 0) {
    throw new AppError(
      400,
      "NO_ENABLED_TIERS",
      "Enable at least one license tier before publishing a beat",
    );
  }
}

export async function serializeBeatForClient(beat: BeatWithRelations) {
  const [coverArtUrl, previewMp3Url] = await Promise.all([
    createPresignedReadUrl(beat.coverArtKey),
    createPresignedReadUrl(beat.previewMp3Key),
  ]);

  return {
    id: beat.id,
    title: beat.title,
    bpm: beat.bpm,
    musicalKey: beat.musicalKey,
    genre: beat.genre,
    status: beat.status,
    coverArtUrl,
    previewMp3Url,
    availableFiles: {
      hasUntaggedMp3: Boolean(beat.untaggedMp3Key),
      hasUntaggedWav: Boolean(beat.untaggedWavKey),
      hasStemsZip: Boolean(beat.stemsZipKey),
    },
    producer: beat.producer,
    licenseTiers: beat.licenseTiers
      .slice()
      .sort((a, b) => a.priceCents - b.priceCents)
      .map((tier) => ({
        id: tier.id,
        tierType: tier.tierType,
        priceCents: tier.priceCents,
        streamLimit: tier.streamLimit,
        termYears: tier.termYears,
        isEnabled: tier.isEnabled,
      })),
    createdAt: beat.createdAt,
  };
}
