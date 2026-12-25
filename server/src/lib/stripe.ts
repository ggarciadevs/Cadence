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
