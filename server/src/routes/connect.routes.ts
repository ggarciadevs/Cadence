import { Router } from "express";
import { prisma } from "../lib/prisma";
import { getStripeClient, resolveClientBaseUrl } from "../lib/stripe";
import { requireAuth, requireRole } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";

export const connectRouter = Router();

/**
 * Retrieves the producer's Stripe Accounts v2 (Express) onboarding & payout readiness.
 * Live-queries Stripe rather than trusting return-URL query parameters so
 * DB state always matches Stripe's verified KYC/transfer capabilities.
 */
connectRouter.get(
  "/status",
  requireAuth,
  requireRole("PRODUCER"),
  async (req, res, next) => {
    try {
      const producer = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: { id: true, stripeAccountId: true, stripeOnboarded: true },
      });

      if (!producer) {
        throw new AppError(404, "USER_NOT_FOUND", "Producer account not found");
      }

      if (!producer.stripeAccountId) {
        res.status(200).json({
          connected: false,
          onboarded: false,
          detailsSubmitted: false,
          chargesEnabled: false,
          payoutsEnabled: false,
        });
        return;
      }

      const stripe = getStripeClient();
      const account = await stripe.v2.core.accounts.retrieve(producer.stripeAccountId, {
        include: ["configuration.merchant", "configuration.recipient", "requirements"],
      });

      const cardStatus = account.configuration?.merchant?.capabilities?.card_payments?.status;
      const transferStatus =
        account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status;

      const chargesEnabled = cardStatus === "active";
      const payoutsEnabled = transferStatus === "active";
      const pendingEntries = account.requirements?.entries?.length ?? 0;
      const detailsSubmitted = payoutsEnabled || pendingEntries === 0;
      const onboarded = payoutsEnabled;

      if (onboarded !== producer.stripeOnboarded) {
        await prisma.user.update({
          where: { id: producer.id },
          data: { stripeOnboarded: onboarded },
        });
      }

      res.status(200).json({
        connected: true,
        onboarded,
        detailsSubmitted,
        chargesEnabled,
        payoutsEnabled,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * Creates (if missing) a Stripe Accounts v2 connected account with Express Dashboard
 * and generates a short-lived hosted onboarding Account Link redirecting back to /studio.
 */
connectRouter.post(
  "/onboard",
  requireAuth,
  requireRole("PRODUCER"),
  async (req, res, next) => {
    try {
      const producer = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: { id: true, email: true, displayName: true, stripeAccountId: true },
      });

      if (!producer) {
        throw new AppError(404, "USER_NOT_FOUND", "Producer account not found");
      }

      const stripe = getStripeClient();
      let stripeAccountId = producer.stripeAccountId;

      if (!stripeAccountId) {
        const account = await stripe.v2.core.accounts.create({
          contact_email: producer.email,
          display_name: producer.displayName,
          dashboard: "express",
          identity: {
            country: "us",
          },
          defaults: {
            responsibilities: {
              fees_collector: "application",
              losses_collector: "stripe",
            },
          },
          configuration: {
            merchant: {
              capabilities: {
                card_payments: { requested: true },
              },
            },
            recipient: {
              capabilities: {
                stripe_balance: {
                  stripe_transfers: { requested: true },
                },
              },
            },
          },
          metadata: {
            cadenceUserId: producer.id,
          },
        });

        stripeAccountId = account.id;
        await prisma.user.update({
          where: { id: producer.id },
          data: { stripeAccountId },
        });
      }

      const clientOrigin = resolveClientBaseUrl(req.headers.origin);
      const accountLink = await stripe.v2.core.accountLinks.create({
        account: stripeAccountId,
        use_case: {
          type: "account_onboarding",
          account_onboarding: {
            refresh_url: `${clientOrigin}/studio?connect=refresh`,
            return_url: `${clientOrigin}/studio?connect=return`,
          },
        },
      });

      res.status(200).json({ url: accountLink.url });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * Generates a single-use Account Link for the producer's Stripe Express Dashboard
 * so they can inspect payouts, tax forms, and linked bank details.
 */
connectRouter.post(
  "/dashboard",
  requireAuth,
  requireRole("PRODUCER"),
  async (req, res, next) => {
    try {
      const producer = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: { stripeAccountId: true, stripeOnboarded: true },
      });

      if (!producer?.stripeAccountId || !producer.stripeOnboarded) {
        throw new AppError(
          409,
          "CONNECT_NOT_ONBOARDED",
          "Complete Stripe payout onboarding before opening your payout dashboard.",
        );
      }

      const stripe = getStripeClient();
      const clientOrigin = resolveClientBaseUrl(req.headers.origin);
      const dashboardLink = await stripe.v2.core.accountLinks.create({
        account: producer.stripeAccountId,
        use_case: {
          type: "account_dashboard",
          account_dashboard: {
            refresh_url: `${clientOrigin}/studio`,
          },
        },
      });

      res.status(200).json({ url: dashboardLink.url });
    } catch (err) {
      next(err);
    }
  },
);
