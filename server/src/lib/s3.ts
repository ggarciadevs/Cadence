import crypto from "crypto";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../config/env";
import { AppError } from "../middleware/errorHandler";

export type UploadSlot =
  | "coverArt"
  | "previewMp3"
  | "untaggedMp3"
  | "untaggedWav"
  | "stemsZip";

interface SlotRule {
  maxBytes: number;
  extensionsByMime: Record<string, string>;
}

const MB = 1024 * 1024;

export const UPLOAD_SLOTS: Record<UploadSlot, SlotRule> = {
  coverArt: {
    maxBytes: 5 * MB,
    extensionsByMime: {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    },
  },
  previewMp3: {
    maxBytes: 25 * MB,
    extensionsByMime: {
      "audio/mpeg": "mp3",
      "audio/mp3": "mp3",
    },
  },
  untaggedMp3: {
    maxBytes: 25 * MB,
    extensionsByMime: {
      "audio/mpeg": "mp3",
      "audio/mp3": "mp3",
    },
  },
  untaggedWav: {
    maxBytes: 150 * MB,
    extensionsByMime: {
      "audio/wav": "wav",
      "audio/x-wav": "wav",
      "audio/wave": "wav",
    },
  },
  stemsZip: {
    maxBytes: 500 * MB,
    extensionsByMime: {
      "application/zip": "zip",
      "application/x-zip-compressed": "zip",
    },
  },
};

const PRESIGN_UPLOAD_TTL_SECONDS = 120;
const PRESIGN_READ_TTL_SECONDS = 900;

let cachedS3Client: S3Client | null = null;

export function isS3Configured(): boolean {
  return Boolean(
    env.AWS_REGION &&
      env.AWS_S3_BUCKET &&
      env.AWS_ACCESS_KEY_ID &&
      env.AWS_SECRET_ACCESS_KEY,
  );
}

function getS3ClientAndBucket(): { client: S3Client; bucket: string } {
  if (!isS3Configured()) {
    throw new AppError(
      503,
      "S3_NOT_CONFIGURED",
      "AWS S3 environment variables are not configured on the server.",
    );
  }

  if (!cachedS3Client) {
    cachedS3Client = new S3Client({
      region: env.AWS_REGION!,
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY!,
      },
    });
  }

  return { client: cachedS3Client, bucket: env.AWS_S3_BUCKET! };
}

export async function createPresignedUploadUrl(params: {
  producerId: string;
  slot: UploadSlot;
  contentType: string;
  fileSize: number;
}): Promise<{ uploadUrl: string; key: string; expiresInSeconds: number }> {
  const rule = UPLOAD_SLOTS[params.slot];
  const normalizedMime = params.contentType.trim().toLowerCase();
  const ext = rule.extensionsByMime[normalizedMime];

  if (!ext) {
    throw new AppError(
      400,
      "UNSUPPORTED_FILE_TYPE",
      `Unsupported contentType '${params.contentType}' for ${params.slot}`,
    );
  }

  if (params.fileSize <= 0 || params.fileSize > rule.maxBytes) {
    const maxMb = Math.round(rule.maxBytes / MB);
    throw new AppError(
      400,
      "FILE_TOO_LARGE",
      `File for ${params.slot} must be between 1 byte and ${maxMb} MB`,
    );
  }

  const { client, bucket } = getS3ClientAndBucket();
  const key = `beats/${params.producerId}/${params.slot}/${crypto.randomUUID()}.${ext}`;

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: normalizedMime,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: PRESIGN_UPLOAD_TTL_SECONDS,
  });

  return {
    uploadUrl,
    key,
    expiresInSeconds: PRESIGN_UPLOAD_TTL_SECONDS,
  };
}

export async function createPresignedReadUrl(
  key: string,
  expiresInSeconds = PRESIGN_READ_TTL_SECONDS,
): Promise<string | null> {
  if (!isS3Configured()) {
    return null;
  }

  const { client, bucket } = getS3ClientAndBucket();
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

export async function uploadBufferToS3(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<void> {
  const { client, bucket } = getS3ClientAndBucket();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    }),
  );
}
