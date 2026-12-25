import { Router } from "express";
import type Stripe from "stripe";
import { createAndStoreContractPdf } from "../lib/contracts";
import { prisma } from "../lib/prisma";
import { verifyStripeWebhookEvent } from "../lib/stripe";

export const webhooksRouter = Router();

function computeLicenseExpiration(issuedAt: Date, termYears: number | null): Date | null {
  if (!termYears) return null;
  const expires = new Date(issuedAt.getTime());
  expires.setUTCFullYear(expires.getUTCFullYear() + termYears);
  return expires;
}

webhooksRouter.post("/stripe", async (req, res, next) => {
  try {
    const rawBody = req.body as Buffer;
    const event = verifyStripeWebhookEvent(rawBody, req.headers["stripe-signature"]);

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      await fulfillCheckoutSession(session.id);
    } else if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;
      await prisma.order.updateMany({
        where: { stripeSessionId: session.id, status: "PENDING" },
        data: { status: "FAILED" },
      });
    }

    res.status(200).json({ received: true });
  } catch (err) {
    next(err);
  }
});

async function fulfillCheckoutSession(stripeSessionId: string): Promise<void> {
  const existingOrder = await prisma.order.findUnique({
    where: { stripeSessionId },
    include: {
      contract: true,
      buyer: { select: { id: true, displayName: true, legalName: true } },
      beat: {
        include: {
          producer: { select: { id: true, displayName: true, legalName: true } },
        },
      },
      licenseTier: true,
    },
  });

  if (!existingOrder) {
    console.warn(`Stripe webhook received for unknown session: ${stripeSessionId}`);
    return;
  }

  // Idempotency fast-path: repeated Stripe webhook deliveries do not duplicate fulfillment.
  if (existingOrder.status === "COMPLETED" && existingOrder.contract) {
    return;
  }

  const issuedAt = new Date();
  const licenseExpiresAt = computeLicenseExpiration(
    issuedAt,
    existingOrder.licenseTier.termYears,
  );
  const isExclusive = existingOrder.licenseTier.tierType === "EXCLUSIVE";

  const lockResult = await prisma.$transaction(async (tx) => {
    const freshOrder = await tx.order.findUnique({
      where: { id: existingOrder.id },
      include: { contract: true },
    });

    if (!freshOrder || (freshOrder.status === "COMPLETED" && freshOrder.contract)) {
      return { status: "DEDUPLICATED" as const, hasPriorActiveLeases: false };
    }

    let hasPriorActiveLeases = false;

    if (isExclusive) {
      // Atomic conditional update prevents concurrent exclusive purchases from double-selling.
      const exclusiveClaim = await tx.beat.updateMany({
        where: {
          id: existingOrder.beatId,
          status: { not: "SOLD_EXCLUSIVE" },
        },
        data: { status: "SOLD_EXCLUSIVE" },
      });

      if (exclusiveClaim.count === 0) {
        const winningOtherOrder = await tx.order.findFirst({
          where: {
            beatId: existingOrder.beatId,
            id: { not: existingOrder.id },
            status: "COMPLETED",
            licenseTier: { tierType: "EXCLUSIVE" },
          },
          select: { id: true },
        });
        if (winningOtherOrder) {
          await tx.order.update({
            where: { id: existingOrder.id },
            data: { status: "FAILED" },
          });
          return { status: "EXCLUSIVE_RACE_LOST" as const, hasPriorActiveLeases: false };
        }
        // Same session's concurrent webhook retry already claimed the beat; skip duplicate work.
        return { status: "DEDUPLICATED" as const, hasPriorActiveLeases: false };
      }

      const priorLeaseCount = await tx.order.count({
        where: {
          beatId: existingOrder.beatId,
          id: { not: existingOrder.id },
          status: "COMPLETED",
          licenseTier: { tierType: { not: "EXCLUSIVE" } },
          OR: [
            { licenseExpiresAt: null },
            { licenseExpiresAt: { gt: issuedAt } },
          ],
        },
      });
      hasPriorActiveLeases = priorLeaseCount > 0;
    }

    return { status: "READY_TO_FINALIZE" as const, hasPriorActiveLeases };
  });

  if (lockResult.status !== "READY_TO_FINALIZE") {
    return;
  }

  const { pdfS3Key } = await createAndStoreContractPdf({
    orderId: existingOrder.id,
    issuedAt,
    amountPaidCents: existingOrder.amountPaidCents,
    producerLegalName: existingOrder.beat.producer.legalName,
    producerDisplayName: existingOrder.beat.producer.displayName,
    buyerLegalName: existingOrder.buyer.legalName,
    buyerDisplayName: existingOrder.buyer.displayName,
    beatTitle: existingOrder.beat.title,
    bpm: existingOrder.beat.bpm,
    musicalKey: existingOrder.beat.musicalKey,
    genre: existingOrder.beat.genre,
    tierType: existingOrder.licenseTier.tierType,
    streamLimit: existingOrder.licenseTier.streamLimit,
    termYears: existingOrder.licenseTier.termYears,
    licenseExpiresAt,
    hasPriorActiveLeases: lockResult.hasPriorActiveLeases,
  });

  await prisma.$transaction(async (tx) => {
    await tx.contract.upsert({
      where: { orderId: existingOrder.id },
      update: {},
      create: {
        orderId: existingOrder.id,
        pdfS3Key,
        hasPriorActiveLeases: lockResult.hasPriorActiveLeases,
      },
    });

    await tx.order.update({
      where: { id: existingOrder.id },
      data: {
        status: "COMPLETED",
        licenseExpiresAt,
      },
    });
  });
}
