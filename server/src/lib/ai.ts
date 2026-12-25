import { GoogleGenAI } from "@google/genai";
import type { LicenseTierType } from "@prisma/client";
import { z } from "zod";
import { env } from "../config/env";
import { AppError } from "../middleware/errorHandler";

export interface ExplainLicenseInput {
  beatTitle: string;
  producerName: string;
  tierType: LicenseTierType;
  priceCents: number;
  streamLimit: number | null;
  termYears: number | null;
  hasUntaggedMp3: boolean;
  hasUntaggedWav: boolean;
  hasStemsZip: boolean;
  hasPriorActiveLeases: boolean;
}

const licenseExplanationSchema = z.object({
  summary: z.string().min(1),
  allowedUses: z.array(z.string().min(1)).min(1).max(4),
  restrictions: z.array(z.string().min(1)).min(1).max(4),
  priorLeaseNote: z.string().nullable(),
});

export type LicenseExplanation = z.infer<typeof licenseExplanationSchema>;

let cachedAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(
      503,
      "AI_NOT_CONFIGURED",
      "GEMINI_API_KEY is not configured on the server.",
    );
  }

  if (!cachedAi) {
    cachedAi = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }

  return cachedAi;
}

const MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
];

async function generateWithFallback(ai: GoogleGenAI, prompt: string): Promise<string> {
  let lastError: unknown;

  for (const model of MODEL_CANDIDATES) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (err) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? (err as { status?: number }).status
          : undefined;
      if (status === 404 || status === 503 || status === 429) {
        continue;
      }
      throw err;
    }
  }

  console.error("All Gemini candidate models failed:", lastError);
  throw new AppError(
    503,
    "AI_UNAVAILABLE",
    "AI explainer is temporarily busy. Please try again in a moment.",
  );
}

export async function explainLicenseTier(
  input: ExplainLicenseInput,
): Promise<LicenseExplanation> {
  const ai = getAiClient();

  const deliverables = [
    input.hasUntaggedMp3 ? "Untagged MP3" : null,
    input.hasUntaggedWav ? "Lossless WAV" : null,
    input.hasStemsZip ? "Multi-Track Stems ZIP" : null,
  ]
    .filter(Boolean)
    .join(", ");

  const prompt = [
    "You are a concise music-licensing assistant for Cadence, an independent beat licensing marketplace.",
    "Explain ONLY the exact license facts provided below in plain, practical English for an independent recording artist.",
    "Do NOT invent rights, royalties, or guarantees not supported by the facts below.",
    "",
    "Verified Database Facts:",
    `- Beat: "${input.beatTitle}" by ${input.producerName}`,
    `- Tier: ${input.tierType}`,
    `- Price: $${(input.priceCents / 100).toFixed(2)} USD`,
    `- Monetized Stream Limit: ${input.streamLimit ? input.streamLimit.toLocaleString() : "Unlimited"}`,
    `- Term Length: ${input.termYears ? `${input.termYears} year(s)` : "Perpetual"}`,
    `- Uploaded Deliverables on Beat: ${deliverables || "Audio Master"}`,
    `- Exclusive Prior Active Non-Exclusive Leases Exist: ${input.hasPriorActiveLeases ? "YES" : "NO"}`,
    "",
    "Return valid JSON matching this exact schema:",
    "{",
    '  "summary": "2-sentence plain-English overview of what this license gives the artist",',
    '  "allowedUses": ["2 to 3 concise bullets of what is permitted"],',
    '  "restrictions": ["2 to 3 concise bullets of key limits/boundaries"],',
    '  "priorLeaseNote": "Short explanation ONLY if Exclusive and prior active leases exist, otherwise null"',
    "}",
  ].join("\n");

  const rawText = await generateWithFallback(ai, prompt);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new AppError(502, "AI_INVALID_JSON", "AI service returned malformed JSON");
  }

  return licenseExplanationSchema.parse(parsedJson);
}
