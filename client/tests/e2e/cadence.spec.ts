import { expect, test, type Page, type Route } from "@playwright/test";

const TINY_COVER_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#2E4036"/></svg>',
  );

// 44-byte valid silent WAV header so HTMLAudioElement stays error-free in headless Chrome.
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

const PRODUCER_USER = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "producer@cadence.test",
  role: "PRODUCER",
  displayName: "GG Studio",
  legalName: "Gabriel Garcia",
  stripeOnboarded: false,
  createdAt: "2026-12-01T00:00:00.000Z",
};

const ARTIST_USER = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "artist@cadence.test",
  role: "ARTIST",
  displayName: "Maya Vocal",
  legalName: "Maya Lin",
  stripeOnboarded: false,
  createdAt: "2026-12-01T00:00:00.000Z",
};

const SAMPLE_BEATS = [
  {
    id: "beat-solaris",
    title: "Solaris",
    bpm: 128,
    musicalKey: "C Minor",
    genre: "Trap",
    status: "PUBLISHED",
    coverArtUrl: TINY_COVER_DATA_URI,
    previewMp3Url: SILENT_WAV_DATA_URI,
    availableFiles: {
      hasUntaggedMp3: true,
      hasUntaggedWav: true,
      hasStemsZip: false,
    },
    producer: {
      id: PRODUCER_USER.id,
      displayName: "GG Studio",
      stripeOnboarded: true,
    },
    licenseTiers: [
      {
        id: "tier-solaris-mp3",
        tierType: "MP3_LEASE",
        priceCents: 2999,
        streamLimit: 50000,
        termYears: 2,
        isEnabled: true,
      },
      {
        id: "tier-solaris-exc",
        tierType: "EXCLUSIVE",
        priceCents: 49900,
        streamLimit: null,
        termYears: null,
        isEnabled: true,
      },
    ],
    createdAt: "2026-12-10T00:00:00.000Z",
  },
  {
    id: "beat-velvet",
    title: "Velvet Horizon",
    bpm: 92,
    musicalKey: "F Minor",
    genre: "R&B",
    status: "PUBLISHED",
    coverArtUrl: TINY_COVER_DATA_URI,
    previewMp3Url: SILENT_WAV_DATA_URI,
    availableFiles: {
      hasUntaggedMp3: true,
      hasUntaggedWav: false,
      hasStemsZip: false,
    },
    producer: {
      id: "producer-unonboarded",
      displayName: "Unverified Producer",
      stripeOnboarded: false,
    },
    licenseTiers: [
      {
        id: "tier-velvet-mp3",
        tierType: "MP3_LEASE",
        priceCents: 2499,
        streamLimit: 50000,
        termYears: 2,
        isEnabled: true,
      },
    ],
    createdAt: "2026-12-09T00:00:00.000Z",
  },
  {
    id: "beat-obsidian",
    title: "Obsidian Vault",
    bpm: 140,
    musicalKey: "D Minor",
    genre: "Drill",
    status: "SOLD_EXCLUSIVE",
    coverArtUrl: TINY_COVER_DATA_URI,
    previewMp3Url: SILENT_WAV_DATA_URI,
    availableFiles: {
      hasUntaggedMp3: true,
      hasUntaggedWav: true,
      hasStemsZip: true,
    },
    producer: {
      id: PRODUCER_USER.id,
      displayName: "GG Studio",
      stripeOnboarded: true,
    },
    licenseTiers: [
      {
        id: "tier-obsidian-exc",
        tierType: "EXCLUSIVE",
        priceCents: 59900,
        streamLimit: null,
        termYears: null,
        isEnabled: true,
      },
    ],
    createdAt: "2026-12-08T00:00:00.000Z",
  },
];

async function json(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

async function stubPublicCatalogApi(page: Page, user: typeof ARTIST_USER | typeof PRODUCER_USER | null) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const { pathname, searchParams } = url;

    if (pathname === "/api/auth/me") {
      if (!user) {
        return json(route, { error: { code: "UNAUTHORIZED", message: "Auth required" } }, 401);
      }
      return json(route, { user });
    }

    if (pathname === "/api/beats" && route.request().method() === "GET") {
      const genre = searchParams.get("genre");
      const search = searchParams.get("search")?.toLowerCase();
      const filtered = SAMPLE_BEATS.filter((beat) => {
        if (genre && beat.genre.toLowerCase() !== genre.toLowerCase()) return false;
        if (
          search &&
          !beat.title.toLowerCase().includes(search) &&
          !beat.producer.displayName.toLowerCase().includes(search)
        ) {
          return false;
        }
        return true;
      });
      return json(route, { beats: filtered });
    }

    if (pathname === "/api/ai/explain-license" && route.request().method() === "POST") {
      return json(route, {
        explanation: {
          summary: "Non-exclusive MP3 lease permitting up to 50,000 commercial audio streams for 2 years.",
          allowedUses: ["Spotify & Apple Music distribution up to 50,000 streams"],
          restrictions: ["Producer retains underlying composition copyright"],
          priorLeaseNote: null,
        },
        disclaimer: "AI summary for convenience; your generated PDF license contract governs.",
      });
    }

    return json(route, { error: { code: "UNHANDLED_MOCK", message: pathname } }, 404);
  });
}

test.describe("Cadence end-to-end journeys", () => {
  test("landing page renders hero and navigates cleanly to /catalog", async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));
    await stubPublicCatalogApi(page, null);

    await page.goto("/");
    await expect(page.getByText("Sound is the")).toBeVisible();
    await expect(page.getByText("Instrument.")).toBeVisible();

    await page.getByRole("link", { name: /Explore Catalog/i }).click();
    await expect(page).toHaveURL(/\/catalog$/);
    await expect(page.getByText("Solaris")).toBeVisible();
    expect(pageErrors).toHaveLength(0);
  });

  test("catalog filters, payout/exclusive guards, AI license explainer, and persistent player", async ({
    page,
  }) => {
    await stubPublicCatalogApi(page, ARTIST_USER);
    await page.goto("/catalog");

    await expect(page.getByText("Solaris")).toBeVisible();
    await expect(page.getByText("Velvet Horizon")).toBeVisible();
    await expect(page.getByText("Obsidian Vault")).toBeVisible();

    // Producer payouts guard + Exclusive sold lock
    await expect(page.getByRole("button", { name: /Producer Payouts Pending/i })).toBeDisabled();
    await expect(page.getByRole("button", { name: /Exclusive Rights Sold/i })).toBeDisabled();

    // Genre filter + reset
    await page.getByRole("button", { name: "Trap", exact: true }).click();
    await expect(page.getByText("Solaris")).toBeVisible();
    await expect(page.getByText("Velvet Horizon")).not.toBeVisible();

    await page.getByRole("button", { name: /Reset/i }).click();
    await expect(page.getByText("Velvet Horizon")).toBeVisible();

    // AI license explainer drawer
    await page.getByRole("button", { name: /Explain rights/i }).first().click();
    await expect(
      page.getByText(/Non-exclusive MP3 lease permitting up to 50,000 commercial audio streams/i),
    ).toBeVisible();
    await expect(page.getByText(/PDF license contract governs/i)).toBeVisible();

    // Global persistent audio player activation
    await page.getByRole("button", { name: "Play Solaris" }).click();
    await expect(page.getByRole("slider", { name: "Seek preview audio" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Close audio player" })).toBeVisible();
  });

  test("protects /studio from unauthenticated visitors and signs producers in cleanly", async ({
    page,
  }) => {
    let signedIn = false;

    await page.route("**/api/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/auth/me") {
        if (!signedIn) {
          return json(route, { error: { code: "UNAUTHORIZED", message: "Auth required" } }, 401);
        }
        return json(route, { user: PRODUCER_USER });
      }
      if (url.pathname === "/api/auth/login" && route.request().method() === "POST") {
        signedIn = true;
        return json(route, { user: PRODUCER_USER });
      }
      if (url.pathname === "/api/beats/mine") {
        return json(route, { beats: [] });
      }
      if (url.pathname === "/api/connect/status") {
        return json(route, {
          connected: false,
          onboarded: false,
          detailsSubmitted: false,
          chargesEnabled: false,
          payoutsEnabled: false,
        });
      }
      if (url.pathname === "/api/orders/sales") {
        return json(route, {
          summary: {
            salesCount: 0,
            totalGrossCents: 0,
            totalPlatformFeeCents: 0,
            totalNetPayoutCents: 0,
          },
          sales: [],
        });
      }
      return json(route, { error: { code: "NOT_FOUND" } }, 404);
    });

    await page.goto("/studio");
    await expect(page).toHaveURL(/\/login$/);

    await page.getByPlaceholder("you@example.com").fill("producer@cadence.test");
    await page.getByPlaceholder("Enter your password").fill("supersecret123");
    await page.getByRole("button", { name: /Sign in/i }).click();

    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.getByRole("heading", { name: /GG Studio/i })).toBeVisible();
    await expect(page.getByText(/Stripe Express · Not Connected/i)).toBeVisible();
  });

  test("producer studio shows Connect ledger and unlocks tiers dynamically after S3 upload", async ({
    page,
  }) => {
    await page.route("**/api/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/auth/me") return json(route, { user: PRODUCER_USER });
      if (url.pathname === "/api/beats/mine") return json(route, { beats: [] });
      if (url.pathname === "/api/connect/status") {
        return json(route, {
          connected: true,
          onboarded: false,
          detailsSubmitted: false,
          chargesEnabled: false,
          payoutsEnabled: false,
        });
      }
      if (url.pathname === "/api/orders/sales") {
        return json(route, {
          summary: {
            salesCount: 1,
            totalGrossCents: 5000,
            totalPlatformFeeCents: 500,
            totalNetPayoutCents: 4500,
          },
          sales: [],
        });
      }
      if (url.pathname === "/api/uploads/presign" && route.request().method() === "POST") {
        return json(route, {
          uploadUrl: "https://mock-s3.cadence.local/presigned-put",
          key: `beats/${PRODUCER_USER.id}/untaggedMp3/master.mp3`,
          expiresInSeconds: 120,
        });
      }
      return json(route, { error: { code: "NOT_FOUND" } }, 404);
    });

    await page.route("https://mock-s3.cadence.local/**", async (route) => {
      await route.fulfill({ status: 200, body: "" });
    });

    await page.goto("/studio");

    await expect(page.getByText("$45.00")).toBeVisible();
    await expect(page.getByRole("button", { name: /Continue Stripe Setup/i })).toBeVisible();

    // Initially all 4 tiers are locked (0/4 unlocked)
    await expect(page.getByText(/Tiers Unlocked:/i)).toContainText("0/4");

    // Upload untagged MP3 file into the "Untagged Master MP3" dropzone
    const untaggedMp3Card = page.locator("label", { hasText: "Untagged Master MP3" });
    await untaggedMp3Card.locator('input[type="file"]').setInputFiles({
      name: "solaris-master.mp3",
      mimeType: "audio/mpeg",
      buffer: Buffer.from("ID3-mock-mp3"),
    });

    // MP3 Lease + Exclusive Rights unlock (2/4); WAV & Stems stay locked
    await expect(page.getByText(/Tiers Unlocked:/i)).toContainText("2/4");
  });

  test("artist library renders prior-lease badge and prepares tier-restricted S3 downloads", async ({
    page,
  }) => {
    const orderId = "66666666-6666-4666-8666-666666666666";

    await page.route("**/api/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/auth/me") return json(route, { user: ARTIST_USER });
      if (url.pathname === "/api/beats") return json(route, { beats: SAMPLE_BEATS });
      if (url.pathname === "/api/orders/mine") {
        return json(route, {
          orders: [
            {
              id: orderId,
              amountPaidCents: 49900,
              status: "COMPLETED",
              licenseExpiresAt: null,
              isExpired: false,
              createdAt: "2026-12-20T00:00:00.000Z",
              beat: {
                id: "beat-solaris",
                title: "Solaris",
                bpm: 128,
                musicalKey: "C Minor",
                genre: "Trap",
                status: "SOLD_EXCLUSIVE",
                coverArtUrl: TINY_COVER_DATA_URI,
                producer: { id: PRODUCER_USER.id, displayName: "GG Studio" },
                availableFiles: {
                  hasUntaggedMp3: true,
                  hasUntaggedWav: false,
                  hasStemsZip: false,
                },
              },
              licenseTier: {
                id: "tier-solaris-exc",
                tierType: "EXCLUSIVE",
                streamLimit: null,
                termYears: null,
              },
              contract: {
                id: "contract-1",
                hasPriorActiveLeases: true,
                createdAt: "2026-12-20T00:00:00.000Z",
              },
            },
          ],
        });
      }
      if (url.pathname === `/api/orders/${orderId}/downloads`) {
        return json(route, {
          downloads: {
            contractPdfUrl: "https://mock-s3.cadence.local/contract.pdf",
            untaggedMp3Url: "https://mock-s3.cadence.local/master.mp3",
            untaggedWavUrl: null,
            stemsZipUrl: null,
          },
        });
      }
      return json(route, { error: { code: "NOT_FOUND" } }, 404);
    });

    await page.goto("/library");
    await expect(page.getByText("Prior-Lease Clause")).toBeVisible();
    await page.getByRole("button", { name: /Prepare Downloads/i }).click();

    await expect(page.getByRole("link", { name: /Signed PDF Contract/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Untagged MP3/i })).toBeVisible();
  });
});
