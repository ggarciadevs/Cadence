import Stripe from "stripe";
import { env } from "../config/env";
import { AppError } from "../middleware/errorHandler";

let cachedStripe: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(
      503,
      "STRIPE_NOT_CONFIGURED",
      "STRIPE_SECRET_KEY is not configured on the server.",
    );
  }

  if (!cachedStripe) {
    cachedStripe = new Stripe(env.STRIPE_SECRET_KEY);
  }

  return cachedStripe;
}

export const PLATFORM_FEE_BPS = 1000; // 10% platform commission

export function calculateFeeBreakdown(grossCents: number): {
  grossCents: number;
  platformFeeCents: number;
  producerNetCents: number;
} {
  const platformFeeCents = Math.round((grossCents * PLATFORM_FEE_BPS) / 10_000);
  return {
    grossCents,
    platformFeeCents,
    producerNetCents: grossCents - platformFeeCents,
  };
}

export function resolveClientBaseUrl(originHeader: string | undefined): string {
  const defaultOrigin = env.CLIENT_ORIGIN.split(",")[0]?.trim() || "http://localhost:3000";
  if (!originHeader) return defaultOrigin;
  try {
    const url = new URL(originHeader);
    return url.origin;
  } catch {
    return defaultOrigin;
  }
}

export function verifyStripeWebhookEvent(
  rawBody: Buffer,
  signature: string | string[] | undefined,
): Stripe.Event {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError(
      503,
      "STRIPE_WEBHOOK_NOT_CONFIGURED",
      "STRIPE_WEBHOOK_SECRET is not configured on the server.",
    );
  }

  if (!signature || typeof signature !== "string") {
    throw new AppError(400, "MISSING_STRIPE_SIGNATURE", "Missing stripe-signature header");
  }

  const stripe = getStripeClient();
  try {
    return stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    throw new AppError(
      400,
      "INVALID_STRIPE_SIGNATURE",
      err instanceof Error ? err.message : "Invalid Stripe webhook signature",
    );
  }
}
