import zlib from "zlib";
import { describe, expect, it } from "vitest";
import { hashPassword, signAuthToken, verifyAuthToken, verifyPassword } from "../../src/lib/auth";
import {
  getUnlockedTiers,
  validateBeatFileKeys,
  validateTiersAgainstFiles,
} from "../../src/lib/beats";
import { generateLicensePdfBuffer } from "../../src/lib/contracts";
import { UPLOAD_SLOTS } from "../../src/lib/s3";
import {
  PLATFORM_FEE_BPS,
  calculateFeeBreakdown,
  resolveClientBaseUrl,
} from "../../src/lib/stripe";

function extractPdfText(buffer: Buffer): string {
  const raw = buffer.toString("latin1");
  const chunks: string[] = [raw];
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;

  for (const match of raw.matchAll(streamRegex)) {
    const compressed = Buffer.from(match[1], "latin1");
    try {
      const inflated = zlib.inflateSync(compressed).toString("latin1");
      chunks.push(inflated);
      // PDFKit encodes glyphs inside hex TJ arrays like [<457863> 20 <6c7573697665>] TJ
      const hexSegments = [...inflated.matchAll(/<([0-9a-fA-F]+)>/g)].map((m) =>
        Buffer.from(m[1], "hex").toString("utf8"),
      );
      if (hexSegments.length > 0) {
        chunks.push(hexSegments.join(""));
      }
    } catch {
      // Uncompressed or non-Flate streams are already included in `raw`.
    }
  }

  return chunks.join("\n");
}

describe("Cadence domain unit rules", () => {
  describe("S3 upload quotas & key scoping", () => {
    it("enforces 500 MB ceiling on stemsZip and 5 MB on coverArt", () => {
      expect(UPLOAD_SLOTS.stemsZip.maxBytes).toBe(500 * 1024 * 1024);
      expect(UPLOAD_SLOTS.untaggedWav.maxBytes).toBe(150 * 1024 * 1024);
      expect(UPLOAD_SLOTS.untaggedMp3.maxBytes).toBe(25 * 1024 * 1024);
      expect(UPLOAD_SLOTS.coverArt.maxBytes).toBe(5 * 1024 * 1024);
    });

    it("accepts producer-scoped keys and blocks traversal or missing deliverables", () => {
      const producerId = "11111111-1111-4111-8111-111111111111";

      expect(() =>
        validateBeatFileKeys(producerId, {
          coverArtKey: `beats/${producerId}/coverArt/cover.png`,
          previewMp3Key: `beats/${producerId}/previewMp3/preview.mp3`,
          untaggedMp3Key: `beats/${producerId}/untaggedMp3/master.mp3`,
        }),
      ).not.toThrow();

      expect(() =>
        validateBeatFileKeys(producerId, {
          coverArtKey: `beats/other-producer/coverArt/cover.png`,
          previewMp3Key: `beats/${producerId}/previewMp3/preview.mp3`,
          untaggedMp3Key: `beats/${producerId}/untaggedMp3/master.mp3`,
        }),
      ).toThrow(/Invalid S3 key/);

      expect(() =>
        validateBeatFileKeys(producerId, {
          coverArtKey: `beats/${producerId}/coverArt/../secret.png`,
          previewMp3Key: `beats/${producerId}/previewMp3/preview.mp3`,
          untaggedMp3Key: `beats/${producerId}/untaggedMp3/master.mp3`,
        }),
      ).toThrow(/Invalid S3 key/);

      expect(() =>
        validateBeatFileKeys(producerId, {
          coverArtKey: `beats/${producerId}/coverArt/cover.png`,
          previewMp3Key: `beats/${producerId}/previewMp3/preview.mp3`,
          untaggedMp3Key: null,
          untaggedWavKey: null,
        }),
      ).toThrow(/At least one deliverable audio file/);
    });
  });

  describe("Dynamic license tier unlocking", () => {
    it("unlocks only tiers backed by uploaded deliverables", () => {
      expect(
        getUnlockedTiers({
          coverArtKey: "cover.png",
          previewMp3Key: "preview.mp3",
          untaggedMp3Key: "master.mp3",
          untaggedWavKey: null,
          stemsZipKey: null,
        }),
      ).toEqual({
        MP3_LEASE: true,
        WAV_LEASE: false,
        STEMS_LEASE: false,
        EXCLUSIVE: true,
      });

      expect(() =>
        validateTiersAgainstFiles(
          {
            coverArtKey: "cover.png",
            previewMp3Key: "preview.mp3",
            untaggedMp3Key: "master.mp3",
            untaggedWavKey: null,
            stemsZipKey: null,
          },
          [
            {
              tierType: "STEMS_LEASE",
              priceCents: 9900,
              streamLimit: null,
              termYears: null,
              isEnabled: true,
            },
          ],
          "PUBLISHED",
        ),
      ).toThrow(/Cannot enable STEMS_LEASE/);

      expect(() =>
        validateTiersAgainstFiles(
          {
            coverArtKey: "cover.png",
            previewMp3Key: "preview.mp3",
            untaggedMp3Key: "master.mp3",
          },
          [
            {
              tierType: "MP3_LEASE",
              priceCents: 2900,
              streamLimit: 50000,
              termYears: 2,
              isEnabled: false,
            },
          ],
          "PUBLISHED",
        ),
      ).toThrow(/Enable at least one license tier/);
    });
  });

  describe("Stripe fee math & origin resolution", () => {
    it("computes exact integer cent splits at 10% platform commission", () => {
      expect(PLATFORM_FEE_BPS).toBe(1000);
      expect(calculateFeeBreakdown(5000)).toEqual({
        grossCents: 5000,
        platformFeeCents: 500,
        producerNetCents: 4500,
      });

      const oddSplit = calculateFeeBreakdown(2999);
      expect(oddSplit).toEqual({
        grossCents: 2999,
        platformFeeCents: 300,
        producerNetCents: 2699,
      });
      expect(oddSplit.platformFeeCents + oddSplit.producerNetCents).toBe(oddSplit.grossCents);
    });

    it("resolves valid client origins and falls back cleanly on malformed inputs", () => {
      expect(resolveClientBaseUrl("https://cadence.onrender.com/studio")).toBe(
        "https://cadence.onrender.com",
      );
      expect(resolveClientBaseUrl("not-a-valid-url")).toBe("http://localhost:3000");
      expect(resolveClientBaseUrl(undefined)).toBe("http://localhost:3000");
    });
  });

  describe("Auth hashing & JWT verification", () => {
    it("hashes passwords with bcrypt and signs verifiable role tokens", async () => {
      const hash = await hashPassword("correct-horse-battery-staple");
      expect(hash).not.toBe("correct-horse-battery-staple");
      expect(await verifyPassword("correct-horse-battery-staple", hash)).toBe(true);
      expect(await verifyPassword("wrong-password", hash)).toBe(false);

      const token = signAuthToken(
        "22222222-2222-4222-8222-222222222222",
        "PRODUCER",
      );
      const verified = verifyAuthToken(token);
      expect(verified.sub).toBe("22222222-2222-4222-8222-222222222222");
      expect(verified.role).toBe("PRODUCER");
    });
  });

  describe("PDF license contract generation", () => {
    const baseContractInput = {
      orderId: "33333333-3333-4333-8333-333333333333",
      issuedAt: new Date("2026-12-28T12:00:00.000Z"),
      amountPaidCents: 49900,
      producerLegalName: "Gabriel Garcia",
      producerDisplayName: "GG Studio",
      buyerLegalName: "Maya Lin",
      buyerDisplayName: "Maya Vocal",
      beatTitle: "Midnight Telemetry",
      bpm: 142,
      musicalKey: "C Minor",
      genre: "Trap",
      tierType: "EXCLUSIVE" as const,
      streamLimit: null,
      termYears: null,
      licenseExpiresAt: null,
    };

    it("injects the prior non-exclusive lease clause when active leases exist", async () => {
      const pdf = await generateLicensePdfBuffer({
        ...baseContractInput,
        hasPriorActiveLeases: true,
      });

      expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
      const text = extractPdfText(pdf);
      expect(text).toContain("SUBJECT TO PRIOR NON-EXCLUSIVE LICENSES");
      expect(text).toContain("Midnight Telemetry");
      expect(text).toContain("Gabriel Garcia");
      expect(text).toContain("Maya Lin");
    });

    it("omits the prior-lease disclosure when no prior active leases exist", async () => {
      const pdf = await generateLicensePdfBuffer({
        ...baseContractInput,
        hasPriorActiveLeases: false,
      });

      const text = extractPdfText(pdf);
      expect(text).toContain("Exclusive Rights Purchase Agreement");
      expect(text).not.toContain("SUBJECT TO PRIOR NON-EXCLUSIVE LICENSES");
    });
  });
});
