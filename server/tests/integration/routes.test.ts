import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_COOKIE_NAME, signAuthToken } from "../../src/lib/auth";

const mockPrisma = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  beat: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  order: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  contract: {
    upsert: vi.fn(),
  },
}));

const mockStripeClient = vi.hoisted(() => ({
  checkout: {
    sessions: {
      create: vi.fn(),
    },
  },
  webhooks: {
    constructEvent: vi.fn(),
  },
  v2: {
    core: {
      accounts: {
        create: vi.fn(),
        retrieve: vi.fn(),
      },
      accountLinks: {
        create: vi.fn(),
      },
    },
  },
}));

const mockCreatePresignedReadUrl = vi.hoisted(() => vi.fn());
const mockCreateAndStoreContractPdf = vi.hoisted(() => vi.fn());
const mockExplainLicenseTier = vi.hoisted(() => vi.fn());

vi.mock("../../src/lib/prisma", () => ({
  prisma: mockPrisma,
}));

vi.mock("../../src/lib/stripe", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/stripe")>(
    "../../src/lib/stripe",
  );
  const { AppError } = await vi.importActual<
    typeof import("../../src/middleware/errorHandler")
  >("../../src/middleware/errorHandler");
  return {
    ...actual,
    getStripeClient: () => mockStripeClient,
    verifyStripeWebhookEvent: vi.fn((rawBody: Buffer, sig: string | string[] | undefined) => {
      if (sig === "sig_invalid") {
        throw new AppError(400, "INVALID_STRIPE_SIGNATURE", "Invalid Stripe webhook signature");
      }
      return JSON.parse(rawBody.toString("utf8"));
    }),
  };
});

vi.mock("../../src/lib/s3", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/s3")>("../../src/lib/s3");
  return {
    ...actual,
    createPresignedReadUrl: mockCreatePresignedReadUrl,
  };
});

vi.mock("../../src/lib/contracts", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/contracts")>(
    "../../src/lib/contracts",
  );
  return {
    ...actual,
    createAndStoreContractPdf: mockCreateAndStoreContractPdf,
  };
});

vi.mock("../../src/lib/ai", () => ({
  explainLicenseTier: mockExplainLicenseTier,
}));

import { createApp } from "../../src/app";

const PRODUCER_ID = "11111111-1111-4111-8111-111111111111";
const ARTIST_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_ARTIST_ID = "33333333-3333-4333-8333-333333333333";
const BEAT_ID = "44444444-4444-4444-8444-444444444444";
const TIER_ID = "55555555-5555-4555-8555-555555555555";
const ORDER_ID = "66666666-6666-4666-8666-666666666666";

function authCookieFor(userId: string, role: "PRODUCER" | "ARTIST"): string {
  const token = signAuthToken(userId, role);
  return `${AUTH_COOKIE_NAME}=${token}`;
}

describe("Cadence API integration routes", () => {
  const app = createApp();

  beforeEach(() => {
    mockPrisma.$queryRaw.mockReset();
    mockPrisma.$transaction.mockReset();
    mockPrisma.user.findUnique.mockReset();
    mockPrisma.user.update.mockReset();
    mockPrisma.beat.findUnique.mockReset();
    mockPrisma.beat.updateMany.mockReset();
    mockPrisma.order.create.mockReset();
    mockPrisma.order.findUnique.mockReset();
    mockPrisma.order.findMany.mockReset();
    mockPrisma.order.findFirst.mockReset();
    mockPrisma.order.count.mockReset();
    mockPrisma.order.update.mockReset();
    mockPrisma.order.updateMany.mockReset();
    mockPrisma.contract.upsert.mockReset();

    mockStripeClient.checkout.sessions.create.mockReset();
    mockStripeClient.v2.core.accounts.create.mockReset();
    mockStripeClient.v2.core.accounts.retrieve.mockReset();
    mockStripeClient.v2.core.accountLinks.create.mockReset();

    mockCreatePresignedReadUrl.mockReset();
    mockCreateAndStoreContractPdf.mockReset();
    mockExplainLicenseTier.mockReset();

    mockPrisma.user.findUnique.mockImplementation(
      async ({ where }: { where: { id?: string } }) => {
        if (where.id === PRODUCER_ID) {
          return {
            id: PRODUCER_ID,
            email: "producer@cadence.test",
            role: "PRODUCER",
            displayName: "Producer One",
            legalName: "Gabriel Garcia",
            stripeAccountId: "acct_v2_producer",
            stripeOnboarded: true,
            createdAt: new Date("2026-12-01T00:00:00.000Z"),
          };
        }
        if (where.id === ARTIST_ID) {
          return {
            id: ARTIST_ID,
            email: "artist@cadence.test",
            role: "ARTIST",
            displayName: "Artist One",
            legalName: "Maya Lin",
            stripeAccountId: null,
            stripeOnboarded: false,
            createdAt: new Date("2026-12-01T00:00:00.000Z"),
          };
        }
        return null;
      },
    );

    mockCreatePresignedReadUrl.mockImplementation(
      async (key: string) => `https://s3.mock.local/${key}?signed=1`,
    );
  });

  it("reports healthy status from GET /api/health", async () => {
    mockPrisma.$queryRaw.mockResolvedValueOnce([{ "?column?": 1 }]);
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", database: "connected" });
  });

  describe("Auth & role-based access control", () => {
    it("blocks unauthenticated requests and enforces PRODUCER/ARTIST boundaries", async () => {
      const unauthed = await request(app).post("/api/beats").send({});
      expect(unauthed.status).toBe(401);
      expect(unauthed.body.error.code).toBe("UNAUTHORIZED");

      const artistConnect = await request(app)
        .post("/api/connect/onboard")
        .set("Cookie", authCookieFor(ARTIST_ID, "ARTIST"));
      expect(artistConnect.status).toBe(403);
      expect(artistConnect.body.error.code).toBe("FORBIDDEN");

      const producerCheckout = await request(app)
        .post("/api/orders/checkout")
        .set("Cookie", authCookieFor(PRODUCER_ID, "PRODUCER"))
        .send({ beatId: BEAT_ID, licenseTierId: TIER_ID });
      expect(producerCheckout.status).toBe(403);
      expect(producerCheckout.body.error.code).toBe("FORBIDDEN");
    });
    it("blocks untrusted origins via CORS", async () => {
      const blocked = await request(app)
        .get("/api/health")
        .set("Origin", "https://untrusted.example.com");
      expect(blocked.status).toBe(403);
      expect(blocked.body.error.code).toBe("CORS_BLOCKED");
    });
  });

  describe("Stripe Connect v2 onboarding, split checkout, and sales ledger", () => {
    it("creates a v2 Express connected account on onboarding and syncs active transfer status", async () => {
      mockPrisma.user.findUnique
        .mockResolvedValueOnce({
          id: PRODUCER_ID,
          email: "producer@cadence.test",
          role: "PRODUCER",
          displayName: "Producer One",
          legalName: "Gabriel Garcia",
          stripeOnboarded: false,
          createdAt: new Date("2026-12-01T00:00:00.000Z"),
        })
        .mockResolvedValueOnce({
          id: PRODUCER_ID,
          email: "producer@cadence.test",
          displayName: "Producer One",
          stripeAccountId: null,
        });

      mockStripeClient.v2.core.accounts.create.mockResolvedValueOnce({ id: "acct_new_v2" });
      mockStripeClient.v2.core.accountLinks.create.mockResolvedValueOnce({
        url: "https://connect.stripe.com/setup/e/acct_new_v2/token",
      });

      const onboardRes = await request(app)
        .post("/api/connect/onboard")
        .set("Cookie", authCookieFor(PRODUCER_ID, "PRODUCER"))
        .set("Origin", "http://localhost:3000");

      expect(onboardRes.status).toBe(200);
      expect(onboardRes.body.url).toBe("https://connect.stripe.com/setup/e/acct_new_v2/token");
      expect(mockStripeClient.v2.core.accounts.create).toHaveBeenCalledWith(
        expect.objectContaining({
          dashboard: "express",
          defaults: {
            responsibilities: {
              fees_collector: "application",
              losses_collector: "stripe",
            },
          },
        }),
      );
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: PRODUCER_ID },
        data: { stripeAccountId: "acct_new_v2" },
      });

      mockPrisma.user.findUnique
        .mockResolvedValueOnce({
          id: PRODUCER_ID,
          email: "producer@cadence.test",
          role: "PRODUCER",
          displayName: "Producer One",
          legalName: "Gabriel Garcia",
          stripeOnboarded: false,
          createdAt: new Date("2026-12-01T00:00:00.000Z"),
        })
        .mockResolvedValueOnce({
          id: PRODUCER_ID,
          stripeAccountId: "acct_new_v2",
          stripeOnboarded: false,
        });
      mockStripeClient.v2.core.accounts.retrieve.mockResolvedValueOnce({
        configuration: {
          merchant: { capabilities: { card_payments: { status: "active" } } },
          recipient: {
            capabilities: { stripe_balance: { stripe_transfers: { status: "active" } } },
          },
        },
        requirements: { entries: [] },
      });

      const statusRes = await request(app)
        .get("/api/connect/status")
        .set("Cookie", authCookieFor(PRODUCER_ID, "PRODUCER"));

      expect(statusRes.status).toBe(200);
      expect(statusRes.body).toEqual({
        connected: true,
        onboarded: true,
        detailsSubmitted: true,
        chargesEnabled: true,
        payoutsEnabled: true,
      });
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: PRODUCER_ID },
        data: { stripeOnboarded: true },
      });
    });

    it("blocks checkout if producer is not onboarded and configures 90/10 destination split when ready", async () => {
      mockPrisma.beat.findUnique.mockResolvedValueOnce({
        id: BEAT_ID,
        title: "Night Signal",
        bpm: 138,
        musicalKey: "A Minor",
        status: "PUBLISHED",
        producerId: PRODUCER_ID,
        producer: {
          id: PRODUCER_ID,
          displayName: "Producer One",
          stripeAccountId: null,
          stripeOnboarded: false,
        },
        licenseTiers: [
          { id: TIER_ID, tierType: "WAV_LEASE", priceCents: 4900, isEnabled: true },
        ],
      });

      const blockedRes = await request(app)
        .post("/api/orders/checkout")
        .set("Cookie", authCookieFor(ARTIST_ID, "ARTIST"))
        .send({ beatId: BEAT_ID, licenseTierId: TIER_ID });

      expect(blockedRes.status).toBe(409);
      expect(blockedRes.body.error.code).toBe("PRODUCER_PAYOUTS_NOT_CONFIGURED");

      mockPrisma.beat.findUnique.mockResolvedValueOnce({
        id: BEAT_ID,
        title: "Night Signal",
        bpm: 138,
        musicalKey: "A Minor",
        status: "PUBLISHED",
        producerId: PRODUCER_ID,
        producer: {
          id: PRODUCER_ID,
          displayName: "Producer One",
          stripeAccountId: "acct_v2_producer",
          stripeOnboarded: true,
        },
        licenseTiers: [
          { id: TIER_ID, tierType: "WAV_LEASE", priceCents: 4900, isEnabled: true },
        ],
      });
      mockStripeClient.checkout.sessions.create.mockResolvedValueOnce({
        id: "cs_test_split_1",
        url: "https://checkout.stripe.com/pay/cs_test_split_1",
      });
      mockPrisma.order.create.mockResolvedValueOnce({ id: ORDER_ID });

      const okRes = await request(app)
        .post("/api/orders/checkout")
        .set("Cookie", authCookieFor(ARTIST_ID, "ARTIST"))
        .send({ beatId: BEAT_ID, licenseTierId: TIER_ID });

      expect(okRes.status).toBe(201);
      expect(okRes.body).toEqual({
        checkoutUrl: "https://checkout.stripe.com/pay/cs_test_split_1",
        orderId: ORDER_ID,
      });
      expect(mockStripeClient.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          payment_intent_data: {
            application_fee_amount: 490,
            transfer_data: { destination: "acct_v2_producer" },
          },
        }),
      );
    });

    it("computes producer gross, platform fee, and 90% net totals in GET /api/orders/sales", async () => {
      mockPrisma.order.findMany.mockResolvedValueOnce([
        {
          id: ORDER_ID,
          createdAt: new Date("2026-12-28T10:00:00.000Z"),
          amountPaidCents: 10000,
          beat: { id: BEAT_ID, title: "Chrome Echo" },
          buyer: { id: ARTIST_ID, displayName: "Artist One" },
          licenseTier: { id: TIER_ID, tierType: "EXCLUSIVE" },
        },
      ]);

      const res = await request(app)
        .get("/api/orders/sales")
        .set("Cookie", authCookieFor(PRODUCER_ID, "PRODUCER"));

      expect(res.status).toBe(200);
      expect(res.body.summary).toEqual({
        salesCount: 1,
        totalGrossCents: 10000,
        totalPlatformFeeCents: 1000,
        totalNetPayoutCents: 9000,
      });
      expect(res.body.sales[0].netPayoutCents).toBe(9000);
    });
  });

  describe("Stripe webhook idempotency & atomic exclusive lock", () => {
    it("rejects webhooks with invalid Stripe signatures", async () => {
      const res = await request(app)
        .post("/api/webhooks/stripe")
        .set("Content-Type", "application/json")
        .set("stripe-signature", "sig_invalid")
        .send(JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_1" } } }));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("INVALID_STRIPE_SIGNATURE");
    });

    it("deduplicates repeated completed webhook events without rewriting contracts", async () => {
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: ORDER_ID,
        stripeSessionId: "cs_dup_1",
        status: "COMPLETED",
        contract: { id: "contract_1" },
        buyer: { id: ARTIST_ID, displayName: "Artist One", legalName: "Maya Lin" },
        beat: {
          id: BEAT_ID,
          title: "Solaris",
          bpm: 120,
          musicalKey: "D Minor",
          genre: "R&B",
          producer: { id: PRODUCER_ID, displayName: "Producer One", legalName: "Gabriel Garcia" },
        },
        licenseTier: { id: TIER_ID, tierType: "MP3_LEASE", streamLimit: 50000, termYears: 2 },
      });

      const res = await request(app)
        .post("/api/webhooks/stripe")
        .set("Content-Type", "application/json")
        .set("stripe-signature", "sig_valid")
        .send(
          JSON.stringify({
            type: "checkout.session.completed",
            data: { object: { id: "cs_dup_1" } },
          }),
        );

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockCreateAndStoreContractPdf).not.toHaveBeenCalled();
    });

    it("marks competing exclusive checkout FAILED when atomic SOLD_EXCLUSIVE lock loses race", async () => {
      const txMock = {
        order: {
          findUnique: vi.fn().mockResolvedValueOnce({
            id: ORDER_ID,
            status: "PENDING",
            contract: null,
          }),
          findFirst: vi.fn().mockResolvedValueOnce({ id: "winning_order_id" }),
          update: vi.fn().mockResolvedValueOnce({ id: ORDER_ID, status: "FAILED" }),
          count: vi.fn(),
        },
        beat: {
          updateMany: vi.fn().mockResolvedValueOnce({ count: 0 }),
        },
      };

      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: ORDER_ID,
        beatId: BEAT_ID,
        stripeSessionId: "cs_race_lost",
        amountPaidCents: 49900,
        status: "PENDING",
        contract: null,
        buyer: { id: ARTIST_ID, displayName: "Artist One", legalName: "Maya Lin" },
        beat: {
          id: BEAT_ID,
          title: "Solaris",
          bpm: 120,
          musicalKey: "D Minor",
          genre: "R&B",
          producer: { id: PRODUCER_ID, displayName: "Producer One", legalName: "Gabriel Garcia" },
        },
        licenseTier: { id: TIER_ID, tierType: "EXCLUSIVE", streamLimit: null, termYears: null },
      });
      mockPrisma.$transaction.mockImplementationOnce(async (fn) => fn(txMock));

      const res = await request(app)
        .post("/api/webhooks/stripe")
        .set("Content-Type", "application/json")
        .set("stripe-signature", "sig_valid")
        .send(
          JSON.stringify({
            type: "checkout.session.completed",
            data: { object: { id: "cs_race_lost" } },
          }),
        );

      expect(res.status).toBe(200);
      expect(txMock.beat.updateMany).toHaveBeenCalledWith({
        where: { id: BEAT_ID, status: { not: "SOLD_EXCLUSIVE" } },
        data: { status: "SOLD_EXCLUSIVE" },
      });
      expect(txMock.order.update).toHaveBeenCalledWith({
        where: { id: ORDER_ID },
        data: { status: "FAILED" },
      });
      expect(mockCreateAndStoreContractPdf).not.toHaveBeenCalled();
    });

    it("wins atomic lock on uncontested exclusive purchase, stores contract PDF, and completes order", async () => {
      const lockTx = {
        order: {
          findUnique: vi.fn().mockResolvedValueOnce({
            id: ORDER_ID,
            status: "PENDING",
            contract: null,
          }),
          findFirst: vi.fn(),
          update: vi.fn(),
          count: vi.fn().mockResolvedValueOnce(1),
        },
        beat: {
          updateMany: vi.fn().mockResolvedValueOnce({ count: 1 }),
        },
      };
      const finalizeTx = {
        contract: { upsert: vi.fn().mockResolvedValueOnce({ id: "c1" }) },
        order: { update: vi.fn().mockResolvedValueOnce({ id: ORDER_ID, status: "COMPLETED" }) },
      };

      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: ORDER_ID,
        beatId: BEAT_ID,
        stripeSessionId: "cs_exclusive_win",
        amountPaidCents: 49900,
        status: "PENDING",
        contract: null,
        buyer: { id: ARTIST_ID, displayName: "Artist One", legalName: "Maya Lin" },
        beat: {
          id: BEAT_ID,
          title: "Solaris",
          bpm: 120,
          musicalKey: "D Minor",
          genre: "R&B",
          producer: { id: PRODUCER_ID, displayName: "Producer One", legalName: "Gabriel Garcia" },
        },
        licenseTier: { id: TIER_ID, tierType: "EXCLUSIVE", streamLimit: null, termYears: null },
      });
      mockPrisma.$transaction
        .mockImplementationOnce(async (fn) => fn(lockTx))
        .mockImplementationOnce(async (fn) => fn(finalizeTx));
      mockCreateAndStoreContractPdf.mockResolvedValueOnce({
        pdfS3Key: `contracts/${ORDER_ID}.pdf`,
      });

      const res = await request(app)
        .post("/api/webhooks/stripe")
        .set("Content-Type", "application/json")
        .set("stripe-signature", "sig_valid")
        .send(
          JSON.stringify({
            type: "checkout.session.completed",
            data: { object: { id: "cs_exclusive_win" } },
          }),
        );

      expect(res.status).toBe(200);
      expect(mockCreateAndStoreContractPdf).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId: ORDER_ID,
          hasPriorActiveLeases: true,
        }),
      );
      expect(finalizeTx.contract.upsert).toHaveBeenCalled();
      expect(finalizeTx.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: ORDER_ID },
          data: expect.objectContaining({ status: "COMPLETED" }),
        }),
      );
    });
  });

  describe("Tier-restricted deliverables & AI license explainer", () => {
    it("restricts MP3_LEASE downloads strictly to contract PDF and untagged MP3", async () => {
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: ORDER_ID,
        buyerId: ARTIST_ID,
        status: "COMPLETED",
        licenseExpiresAt: new Date("2028-01-01T00:00:00.000Z"),
        licenseTier: { tierType: "MP3_LEASE" },
        contract: { pdfS3Key: `contracts/${ORDER_ID}.pdf` },
        beat: {
          untaggedMp3Key: "beats/p1/untaggedMp3/a.mp3",
          untaggedWavKey: "beats/p1/untaggedWav/a.wav",
          stemsZipKey: "beats/p1/stemsZip/a.zip",
        },
      });

      const res = await request(app)
        .get(`/api/orders/${ORDER_ID}/downloads`)
        .set("Cookie", authCookieFor(ARTIST_ID, "ARTIST"));

      expect(res.status).toBe(200);
      expect(res.body.downloads).toEqual({
        contractPdfUrl: `https://s3.mock.local/contracts/${ORDER_ID}.pdf?signed=1`,
        untaggedMp3Url: "https://s3.mock.local/beats/p1/untaggedMp3/a.mp3?signed=1",
        untaggedWavUrl: null,
        stemsZipUrl: null,
      });

      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: ORDER_ID,
        buyerId: OTHER_ARTIST_ID,
        status: "COMPLETED",
        licenseExpiresAt: null,
        licenseTier: { tierType: "MP3_LEASE" },
        contract: null,
        beat: {},
      });

      const forbiddenRes = await request(app)
        .get(`/api/orders/${ORDER_ID}/downloads`)
        .set("Cookie", authCookieFor(ARTIST_ID, "ARTIST"));
      expect(forbiddenRes.status).toBe(403);
    });

    it("grounds AI license explanation in database beat & prior-lease context", async () => {
      mockPrisma.beat.findUnique.mockResolvedValueOnce({
        id: BEAT_ID,
        title: "Obsidian Pulse",
        status: "PUBLISHED",
        untaggedMp3Key: "a.mp3",
        untaggedWavKey: "a.wav",
        stemsZipKey: "a.zip",
        producer: { displayName: "Producer One" },
        licenseTiers: [
          {
            id: TIER_ID,
            tierType: "EXCLUSIVE",
            priceCents: 49900,
            streamLimit: null,
            termYears: null,
            isEnabled: true,
          },
        ],
      });
      mockPrisma.order.count.mockResolvedValueOnce(2);
      mockExplainLicenseTier.mockResolvedValueOnce({
        summary: "Exclusive ownership subject to 2 existing leases.",
        allowedUses: ["Unlimited monetization"],
        restrictions: ["Respect prior active lease expiration windows"],
        priorLeaseNote: "Prior non-exclusive leases remain active until expiry.",
      });

      const res = await request(app)
        .post("/api/ai/explain-license")
        .send({ beatId: BEAT_ID, licenseTierId: TIER_ID });

      expect(res.status).toBe(200);
      expect(mockExplainLicenseTier).toHaveBeenCalledWith(
        expect.objectContaining({
          beatTitle: "Obsidian Pulse",
          hasUntaggedMp3: true,
          hasUntaggedWav: true,
          hasStemsZip: true,
          hasPriorActiveLeases: true,
        }),
      );
      expect(res.body.disclaimer).toContain("PDF license contract governs");
    });
  });
});
