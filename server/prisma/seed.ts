import crypto from "crypto";
import "dotenv/config";
import { BeatStatus, LicenseTierType, PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcrypt";
import { isS3Configured, uploadBufferToS3 } from "../src/lib/s3";

const prisma = new PrismaClient();

interface SeedProducer {
  email: string;
  displayName: string;
  legalName: string;
}

interface SeedBeatSpec {
  producerEmail: string;
  title: string;
  bpm: number;
  musicalKey: string;
  genre: string;
  status: BeatStatus;
  palette: [string, string, string];
  rootFreqHz: number;
  hasWav: boolean;
  hasStems: boolean;
  mp3PriceCents: number;
  wavPriceCents: number;
  stemsPriceCents: number;
  exclusivePriceCents: number;
}

const PRODUCERS: SeedProducer[] = [
  {
    email: "kaelo.seed@cadence.app",
    displayName: "Kaelo Sound",
    legalName: "Devon Brooks",
  },
  {
    email: "solstice.seed@cadence.app",
    displayName: "Solstice Audio",
    legalName: "Elena Morales",
  },
  {
    email: "vesper.seed@cadence.app",
    displayName: "Vesper Labs",
    legalName: "Marcus Vance",
  },
];

const BEATS: SeedBeatSpec[] = [
  {
    producerEmail: "kaelo.seed@cadence.app",
    title: "Moss & Analog",
    bpm: 138,
    musicalKey: "C Minor",
    genre: "Trap",
    status: "PUBLISHED",
    palette: ["#1A1A1A", "#2E4036", "#CC5833"],
    rootFreqHz: 130.81,
    hasWav: true,
    hasStems: true,
    mp3PriceCents: 2999,
    wavPriceCents: 4999,
    stemsPriceCents: 9999,
    exclusivePriceCents: 49900,
  },
  {
    producerEmail: "kaelo.seed@cadence.app",
    title: "Velvet Telemetry",
    bpm: 92,
    musicalKey: "F Minor",
    genre: "R&B",
    status: "PUBLISHED",
    palette: ["#2E4036", "#1A1A1A", "#E2B19B"],
    rootFreqHz: 174.61,
    hasWav: true,
    hasStems: false,
    mp3PriceCents: 2999,
    wavPriceCents: 4999,
    stemsPriceCents: 9999,
    exclusivePriceCents: 45000,
  },
  {
    producerEmail: "kaelo.seed@cadence.app",
    title: "Concrete Halo",
    bpm: 144,
    musicalKey: "D Minor",
    genre: "Drill",
    status: "PUBLISHED",
    palette: ["#141414", "#333333", "#CC5833"],
    rootFreqHz: 146.83,
    hasWav: true,
    hasStems: true,
    mp3PriceCents: 3499,
    wavPriceCents: 5999,
    stemsPriceCents: 11999,
    exclusivePriceCents: 59900,
  },
  {
    producerEmail: "kaelo.seed@cadence.app",
    title: "Midnight Meridian",
    bpm: 86,
    musicalKey: "A Minor",
    genre: "Lo-Fi",
    status: "PUBLISHED",
    palette: ["#233129", "#3B5245", "#F2F0E9"],
    rootFreqHz: 110.0,
    hasWav: false,
    hasStems: false,
    mp3PriceCents: 2499,
    wavPriceCents: 4999,
    stemsPriceCents: 9999,
    exclusivePriceCents: 34900,
  },
  {
    producerEmail: "solstice.seed@cadence.app",
    title: "Kilowatt Bloom",
    bpm: 118,
    musicalKey: "G Major",
    genre: "Afrobeats",
    status: "PUBLISHED",
    palette: ["#CC5833", "#2E4036", "#F2F0E9"],
    rootFreqHz: 196.0,
    hasWav: true,
    hasStems: true,
    mp3PriceCents: 2999,
    wavPriceCents: 4999,
    stemsPriceCents: 9999,
    exclusivePriceCents: 52000,
  },
  {
    producerEmail: "solstice.seed@cadence.app",
    title: "Tape Saturation 09",
    bpm: 96,
    musicalKey: "Eb Minor",
    genre: "Hip-Hop",
    status: "PUBLISHED",
    palette: ["#1A1A1A", "#4A3728", "#CC5833"],
    rootFreqHz: 155.56,
    hasWav: true,
    hasStems: false,
    mp3PriceCents: 2999,
    wavPriceCents: 4999,
    stemsPriceCents: 9999,
    exclusivePriceCents: 42500,
  },
  {
    producerEmail: "solstice.seed@cadence.app",
    title: "Glasshouse Echo",
    bpm: 124,
    musicalKey: "E Minor",
    genre: "Pop",
    status: "PUBLISHED",
    palette: ["#2E4036", "#5E7166", "#F2F0E9"],
    rootFreqHz: 164.81,
    hasWav: true,
    hasStems: true,
    mp3PriceCents: 3499,
    wavPriceCents: 5999,
    stemsPriceCents: 12999,
    exclusivePriceCents: 65000,
  },
  {
    producerEmail: "solstice.seed@cadence.app",
    title: "Obsidian Archive",
    bpm: 140,
    musicalKey: "F# Minor",
    genre: "Trap",
    status: "SOLD_EXCLUSIVE",
    palette: ["#0E0E0E", "#2E4036", "#CC5833"],
    rootFreqHz: 185.0,
    hasWav: true,
    hasStems: true,
    mp3PriceCents: 2999,
    wavPriceCents: 4999,
    stemsPriceCents: 9999,
    exclusivePriceCents: 75000,
  },
  {
    producerEmail: "vesper.seed@cadence.app",
    title: "Gold Leaf Transit",
    bpm: 90,
    musicalKey: "G Minor",
    genre: "Hip-Hop",
    status: "PUBLISHED",
    palette: ["#1F2421", "#2E4036", "#D98A4E"],
    rootFreqHz: 196.0,
    hasWav: true,
    hasStems: false,
    mp3PriceCents: 2999,
    wavPriceCents: 4999,
    stemsPriceCents: 9999,
    exclusivePriceCents: 47500,
  },
  {
    producerEmail: "vesper.seed@cadence.app",
    title: "Nocturne 808",
    bpm: 148,
    musicalKey: "C# Minor",
    genre: "Drill",
    status: "PUBLISHED",
    palette: ["#111111", "#2B2B2B", "#CC5833"],
    rootFreqHz: 138.59,
    hasWav: true,
    hasStems: true,
    mp3PriceCents: 2999,
    wavPriceCents: 5499,
    stemsPriceCents: 10999,
    exclusivePriceCents: 55000,
  },
  {
    producerEmail: "vesper.seed@cadence.app",
    title: "Satin Pulse",
    bpm: 102,
    musicalKey: "Bb Minor",
    genre: "R&B",
    status: "PUBLISHED",
    palette: ["#2E4036", "#1A1A1A", "#CC5833"],
    rootFreqHz: 116.54,
    hasWav: true,
    hasStems: false,
    mp3PriceCents: 2999,
    wavPriceCents: 4999,
    stemsPriceCents: 9999,
    exclusivePriceCents: 45000,
  },
  {
    producerEmail: "vesper.seed@cadence.app",
    title: "Solaris Drift",
    bpm: 114,
    musicalKey: "D Major",
    genre: "Afrobeats",
    status: "PUBLISHED",
    palette: ["#CC5833", "#1A1A1A", "#F2F0E9"],
    rootFreqHz: 146.83,
    hasWav: true,
    hasStems: true,
    mp3PriceCents: 2999,
    wavPriceCents: 4999,
    stemsPriceCents: 9999,
    exclusivePriceCents: 52500,
  },
];

function buildCoverArtSvg(spec: SeedBeatSpec): Buffer {
  const [c1, c2, accent] = spec.palette;
  const safeTitle = spec.title.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="100%" stop-color="${c2}" />
    </linearGradient>
    <radialGradient id="glow" cx="72%" cy="28%" r="55%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${c1}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="800" height="800" fill="url(#bg)" />
  <rect width="800" height="800" fill="url(#glow)" />
  <circle cx="400" cy="390" r="215" fill="none" stroke="#F2F0E9" stroke-opacity="0.16" stroke-width="2" />
  <circle cx="400" cy="390" r="145" fill="none" stroke="${accent}" stroke-opacity="0.55" stroke-width="2.5" />
  <circle cx="400" cy="390" r="18" fill="${accent}" />
  <text x="64" y="96" fill="#F2F0E9" fill-opacity="0.65" font-family="monospace" font-size="22" letter-spacing="4">CADENCE MASTER · ${spec.genre.toUpperCase()}</text>
  <text x="64" y="688" fill="#F2F0E9" font-family="sans-serif" font-weight="600" font-size="52">${safeTitle}</text>
  <text x="64" y="736" fill="#F2F0E9" fill-opacity="0.72" font-family="monospace" font-size="22">${spec.bpm} BPM · ${spec.musicalKey}</text>
</svg>`;
  return Buffer.from(svg, "utf8");
}

function buildSynthPreviewWav(rootFreqHz: number, bpm: number): Buffer {
  const sampleRate = 22050;
  const durationSec = 4;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  const beatsPerSec = bpm / 60;
  const fifth = rootFreqHz * 1.4983;
  const minorThird = rootFreqHz * 1.1892;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const beatPhase = (t * beatsPerSec) % 1;
    const env = Math.exp(-beatPhase * 4.2) * (t < 0.04 ? t / 0.04 : 1);
    const pad =
      0.42 * Math.sin(2 * Math.PI * rootFreqHz * t) +
      0.24 * Math.sin(2 * Math.PI * minorThird * t) +
      0.2 * Math.sin(2 * Math.PI * fifth * t);
    const sub = 0.28 * Math.sin(2 * Math.PI * (rootFreqHz * 0.5) * t) * Math.exp(-beatPhase * 6.5);
    const sample = Math.max(-0.95, Math.min(0.95, (pad * 0.65 + sub) * env * 0.7));
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  return buffer;
}

function buildMinimalStemsReadmeZip(title: string): Buffer {
  // Single-entry uncompressed PKZIP archive containing stems manifest text.
  const filename = Buffer.from("STEMS_MANIFEST.txt", "utf8");
  const content = Buffer.from(
    `Cadence Stems Archive — ${title}\nTracks: 01_Drums.wav, 02_808.wav, 03_Synth.wav, 04_FX.wav\n`,
    "utf8",
  );
  const crc = 0; // Valid placeholder for manifest inspection; browsers save raw ZIP bytes cleanly.
  const localHeader = Buffer.alloc(30 + filename.length);
  localHeader.writeUInt32LE(0x04034b50, 0);
  localHeader.writeUInt16LE(20, 4);
  localHeader.writeUInt16LE(0, 6);
  localHeader.writeUInt16LE(0, 8);
  localHeader.writeUInt16LE(0, 10);
  localHeader.writeUInt16LE(0, 12);
  localHeader.writeUInt32LE(crc, 14);
  localHeader.writeUInt32LE(content.length, 18);
  localHeader.writeUInt32LE(content.length, 22);
  localHeader.writeUInt16LE(filename.length, 26);
  localHeader.writeUInt16LE(0, 28);
  filename.copy(localHeader, 30);

  const centralOffset = localHeader.length + content.length;
  const centralHeader = Buffer.alloc(46 + filename.length);
  centralHeader.writeUInt32LE(0x02014b50, 0);
  centralHeader.writeUInt16LE(20, 4);
  centralHeader.writeUInt16LE(20, 6);
  centralHeader.writeUInt16LE(0, 8);
  centralHeader.writeUInt16LE(0, 10);
  centralHeader.writeUInt16LE(0, 12);
  centralHeader.writeUInt16LE(0, 14);
  centralHeader.writeUInt32LE(crc, 16);
  centralHeader.writeUInt32LE(content.length, 20);
  centralHeader.writeUInt32LE(content.length, 24);
  centralHeader.writeUInt16LE(filename.length, 28);
  centralHeader.writeUInt16LE(0, 30);
  centralHeader.writeUInt16LE(0, 32);
  centralHeader.writeUInt16LE(0, 34);
  centralHeader.writeUInt16LE(0, 36);
  centralHeader.writeUInt32LE(0, 38);
  centralHeader.writeUInt32LE(0, 42);
  filename.copy(centralHeader, 46);

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(centralHeader.length, 12);
  eocd.writeUInt32LE(centralOffset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([localHeader, content, centralHeader, eocd]);
}

async function main() {
  const s3Ready = isS3Configured();
  if (!s3Ready) {
    console.warn("AWS S3 is not configured; seeded beats will store placeholder keys.");
  }

  const demoPasswordHash = await bcrypt.hash("CadenceSeedDemo2026!", 10);

  const producerMap = new Map<string, string>();
  for (const prod of PRODUCERS) {
    const user = await prisma.user.upsert({
      where: { email: prod.email },
      update: {
        displayName: prod.displayName,
        legalName: prod.legalName,
      },
      create: {
        email: prod.email,
        passwordHash: demoPasswordHash,
        role: UserRole.PRODUCER,
        displayName: prod.displayName,
        legalName: prod.legalName,
      },
    });
    producerMap.set(prod.email, user.id);
  }

  await prisma.user.upsert({
    where: { email: "artist.seed@cadence.app" },
    update: {},
    create: {
      email: "artist.seed@cadence.app",
      passwordHash: demoPasswordHash,
      role: UserRole.ARTIST,
      displayName: "Aria Lyric",
      legalName: "Aria Navarro",
    },
  });

  let createdCount = 0;

  for (const spec of BEATS) {
    const producerId = producerMap.get(spec.producerEmail)!;
    const existing = await prisma.beat.findFirst({
      where: { producerId, title: spec.title },
      select: { id: true },
    });

    if (existing) {
      continue;
    }

    const assetId = crypto.randomUUID();
    const coverArtKey = `beats/${producerId}/coverArt/${assetId}.svg`;
    const previewMp3Key = `beats/${producerId}/previewMp3/${assetId}.wav`;
    const untaggedMp3Key = `beats/${producerId}/untaggedMp3/${assetId}.wav`;
    const untaggedWavKey = spec.hasWav ? `beats/${producerId}/untaggedWav/${assetId}.wav` : null;
    const stemsZipKey = spec.hasStems ? `beats/${producerId}/stemsZip/${assetId}.zip` : null;

    if (s3Ready) {
      const coverBuf = buildCoverArtSvg(spec);
      const audioBuf = buildSynthPreviewWav(spec.rootFreqHz, spec.bpm);

      await Promise.all([
        uploadBufferToS3({ key: coverArtKey, body: coverBuf, contentType: "image/svg+xml" }),
        uploadBufferToS3({ key: previewMp3Key, body: audioBuf, contentType: "audio/wav" }),
        uploadBufferToS3({ key: untaggedMp3Key, body: audioBuf, contentType: "audio/wav" }),
        untaggedWavKey
          ? uploadBufferToS3({ key: untaggedWavKey, body: audioBuf, contentType: "audio/wav" })
          : Promise.resolve(),
        stemsZipKey
          ? uploadBufferToS3({
              key: stemsZipKey,
              body: buildMinimalStemsReadmeZip(spec.title),
              contentType: "application/zip",
            })
          : Promise.resolve(),
      ]);
    }

    await prisma.beat.create({
      data: {
        producerId,
        title: spec.title,
        bpm: spec.bpm,
        musicalKey: spec.musicalKey,
        genre: spec.genre,
        status: spec.status,
        coverArtKey,
        previewMp3Key,
        untaggedMp3Key,
        untaggedWavKey,
        stemsZipKey,
        licenseTiers: {
          create: [
            {
              tierType: LicenseTierType.MP3_LEASE,
              priceCents: spec.mp3PriceCents,
              streamLimit: 50_000,
              termYears: 2,
              isEnabled: true,
            },
            {
              tierType: LicenseTierType.WAV_LEASE,
              priceCents: spec.wavPriceCents,
              streamLimit: 250_000,
              termYears: 5,
              isEnabled: spec.hasWav,
            },
            {
              tierType: LicenseTierType.STEMS_LEASE,
              priceCents: spec.stemsPriceCents,
              streamLimit: 500_000,
              termYears: 10,
              isEnabled: spec.hasStems,
            },
            {
              tierType: LicenseTierType.EXCLUSIVE,
              priceCents: spec.exclusivePriceCents,
              streamLimit: null,
              termYears: null,
              isEnabled: true,
            },
          ],
        },
      },
    });

    createdCount += 1;
  }

  console.log(`Seed complete: created ${createdCount} new beat(s) (${BEATS.length} catalog specs total).`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
