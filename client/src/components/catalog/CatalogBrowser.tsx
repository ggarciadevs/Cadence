"use client";

import {
  Lock,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckoutBanner } from "@/components/orders/CheckoutBanner";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAudioPlayer } from "@/context/AudioPlayerContext";
import { useAuth } from "@/context/AuthContext";
import { ApiError, apiFetch } from "@/lib/api";
import type { Beat, LicenseTier, LicenseTierType } from "@/types/beat";

const GENRE_OPTIONS = ["All", "Trap", "Hip-Hop", "R&B", "Pop", "Drill", "Afrobeats", "Lo-Fi"];
const KEY_OPTIONS = [
  "",
  "C Minor",
  "C Major",
  "C# Minor",
  "D Minor",
  "D Major",
  "Eb Minor",
  "E Minor",
  "F Minor",
  "F# Minor",
  "G Minor",
  "G Major",
  "A Minor",
  "Bb Minor",
  "B Minor",
];

const TIER_LABEL: Record<LicenseTierType, string> = {
  MP3_LEASE: "MP3",
  WAV_LEASE: "WAV",
  STEMS_LEASE: "Stems",
  EXCLUSIVE: "Exclusive",
};

function formatDollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function formatTierTerms(tier: LicenseTier): string {
  const streams = tier.streamLimit
    ? `${tier.streamLimit.toLocaleString()} streams`
    : "Unlimited streams";
  const years = tier.termYears ? `${tier.termYears} yr term` : "Perpetual rights";
  return `${streams} · ${years}`;
}

interface LicenseExplanation {
  summary: string;
  allowedUses: string[];
  restrictions: string[];
  priorLeaseNote: string | null;
}

interface ExplanationEntry {
  explanation: LicenseExplanation;
  disclaimer: string;
}

export function CatalogBrowser() {
  const { user } = useAuth();
  const router = useRouter();
  const { currentBeat, isPlaying, playBeat } = useAudioPlayer();

  const [beats, setBeats] = useState<Beat[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkingOutBeatId, setCheckingOutBeatId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("All");
  const [musicalKey, setMusicalKey] = useState("");
  const [minBpm, setMinBpm] = useState("");
  const [maxBpm, setMaxBpm] = useState("");

  const [selectedTierByBeat, setSelectedTierByBeat] = useState<Record<string, string>>({});
  const [explanations, setExplanations] = useState<Record<string, ExplanationEntry>>({});
  const [openExplanationKey, setOpenExplanationKey] = useState<string | null>(null);
  const [loadingExplainKey, setLoadingExplainKey] = useState<string | null>(null);
  const [explainError, setExplainError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (genre !== "All") params.set("genre", genre);
      if (musicalKey) params.set("musicalKey", musicalKey);
      if (minBpm.trim()) params.set("minBpm", minBpm.trim());
      if (maxBpm.trim()) params.set("maxBpm", maxBpm.trim());

      const query = params.toString();
      setLoading(true);
      setFetchError(null);

      apiFetch<{ beats: Beat[] }>(`/api/beats${query ? `?${query}` : ""}`)
        .then((res) => {
          if (!active) return;
          setBeats(res.beats);
        })
        .catch(() => {
          if (!active) return;
          setFetchError("Could not load catalog beats.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [genre, maxBpm, minBpm, musicalKey, search]);

  async function handleCheckout(beat: Beat, tier: LicenseTier | undefined) {
    setCheckoutError(null);

    if (!user) {
      router.push("/login");
      return;
    }

    if (user.role !== "ARTIST") {
      setCheckoutError("Only Artist accounts can purchase licenses. Sign in as an Artist.");
      return;
    }

    if (!tier) return;

    setCheckingOutBeatId(beat.id);
    try {
      const res = await apiFetch<{ checkoutUrl: string }>("/api/orders/checkout", {
        method: "POST",
        body: JSON.stringify({
          beatId: beat.id,
          licenseTierId: tier.id,
        }),
      });
      window.location.assign(res.checkoutUrl);
    } catch (err) {
      setCheckoutError(
        err instanceof ApiError ? err.message : "Could not start Stripe Checkout.",
      );
      setCheckingOutBeatId(null);
    }
  }

  async function handleExplainTier(beat: Beat, tier: LicenseTier | undefined) {
    if (!tier) return;
    const cacheKey = `${beat.id}:${tier.id}`;

    if (openExplanationKey === cacheKey) {
      setOpenExplanationKey(null);
      return;
    }

    setExplainError(null);
    if (explanations[cacheKey]) {
      setOpenExplanationKey(cacheKey);
      return;
    }

    setLoadingExplainKey(cacheKey);
    try {
      const res = await apiFetch<ExplanationEntry>("/api/ai/explain-license", {
        method: "POST",
        body: JSON.stringify({ beatId: beat.id, licenseTierId: tier.id }),
      });
      setExplanations((prev) => ({ ...prev, [cacheKey]: res }));
      setOpenExplanationKey(cacheKey);
    } catch (err) {
      setExplainError(
        err instanceof ApiError ? err.message : "Could not explain license terms.",
      );
    } finally {
      setLoadingExplainKey(null);
    }
  }

  function resetFilters() {
    setSearch("");
    setGenre("All");
    setMusicalKey("");
    setMinBpm("");
    setMaxBpm("");
  }

  const hasFilters =
    Boolean(search) || genre !== "All" || Boolean(musicalKey) || Boolean(minBpm) || Boolean(maxBpm);

  return (
    <div className="space-y-8">
      <CheckoutBanner expected="canceled" />

      {checkoutError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#CC5833]/35 bg-[#CC5833]/10 px-4 py-3 text-[13px] text-[#CC5833]"
        >
          {checkoutError}
        </div>
      )}

      {explainError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#CC5833]/35 bg-[#CC5833]/10 px-4 py-3 text-[13px] text-[#CC5833]"
        >
          {explainError}
        </div>
      )}

      {/* Filter Console */}
      <Card className="p-5 sm:p-6">
        <div className="grid gap-4 lg:grid-cols-12 lg:items-center">
          <div className="relative lg:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1A1A1A]/45" />
            <input
              type="text"
              placeholder="Search beat title or producer…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 w-full rounded-2xl border border-[#1A1A1A]/12 bg-[#F2F0E9]/60 pl-10 pr-4 text-[14px] text-[#1A1A1A] placeholder:text-[#1A1A1A]/40 focus:border-[#2E4036] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5 lg:col-span-5">
            <select
              aria-label="Filter by musical key"
              value={musicalKey}
              onChange={(e) => setMusicalKey(e.target.value)}
              className="h-11 rounded-2xl border border-[#1A1A1A]/12 bg-[#F2F0E9]/60 px-3 text-[13px] text-[#1A1A1A] focus:border-[#2E4036] focus:bg-white focus:outline-none"
            >
              <option value="">All Keys</option>
              {KEY_OPTIONS.filter(Boolean).map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={40}
              max={260}
              placeholder="Min BPM"
              value={minBpm}
              onChange={(e) => setMinBpm(e.target.value)}
              className="h-11 rounded-2xl border border-[#1A1A1A]/12 bg-[#F2F0E9]/60 px-3 text-[13px] text-[#1A1A1A] placeholder:text-[#1A1A1A]/40 focus:border-[#2E4036] focus:bg-white focus:outline-none"
            />

            <input
              type="number"
              min={40}
              max={260}
              placeholder="Max BPM"
              value={maxBpm}
              onChange={(e) => setMaxBpm(e.target.value)}
              className="h-11 rounded-2xl border border-[#1A1A1A]/12 bg-[#F2F0E9]/60 px-3 text-[13px] text-[#1A1A1A] placeholder:text-[#1A1A1A]/40 focus:border-[#2E4036] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end lg:col-span-2">
            {hasFilters ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#1A1A1A]/50">
                <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
              </span>
            )}
          </div>
        </div>

        {/* Genre pills */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#1A1A1A]/10 pt-4">
          {GENRE_OPTIONS.map((g) => {
            const active = g === genre;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGenre(g)}
                className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                  active
                    ? "bg-[#2E4036] text-[#F2F0E9]"
                    : "bg-[#F2F0E9] text-[#1A1A1A]/70 hover:bg-[#E8E5DC] hover:text-[#1A1A1A]"
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Results */}
      {fetchError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#CC5833]/35 bg-[#CC5833]/10 px-4 py-3 text-[13px] text-[#CC5833]"
        >
          {fetchError}
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-96 animate-pulse rounded-[2rem] border border-[#1A1A1A]/10 bg-white/60"
            />
          ))}
        </div>
      ) : beats.length === 0 ? (
        <Card className="py-14 text-center">
          <p className="font-serif text-2xl italic text-[#2E4036]">
            No instrumentals matched those parameters.
          </p>
          <p className="mt-2 text-[13px] text-[#1A1A1A]/65">
            {hasFilters
              ? "Try widening your BPM range or resetting filters."
              : "No beats have been published yet—Producers can upload tracks in Studio."}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {hasFilters && (
              <Button variant="secondary" onClick={resetFilters}>
                Clear filters
              </Button>
            )}
            {user?.role === "PRODUCER" && (
              <Link href="/studio">
                <Button variant="clay">Upload in Studio</Button>
              </Link>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {beats.map((beat) => {
            const isSoldExclusive = beat.status === "SOLD_EXCLUSIVE";
            const isThisBeatLoaded = currentBeat?.id === beat.id;
            const isThisBeatPlaying = isThisBeatLoaded && isPlaying;

            const enabledTiers = beat.licenseTiers.filter((t) => t.isEnabled);
            const selectedTierId =
              selectedTierByBeat[beat.id] ?? enabledTiers[0]?.id ?? "";
            const selectedTier =
              enabledTiers.find((t) => t.id === selectedTierId) ?? enabledTiers[0];

            return (
              <Card
                key={beat.id}
                padded={false}
                className="flex flex-col justify-between overflow-hidden transition-transform duration-300 hover:-translate-y-0.5"
              >
                <div>
                  {/* Cover art + Play control */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1A1A1A]">
                    {beat.coverArtUrl && (
                      <Image
                        src={beat.coverArtUrl}
                        alt={beat.title}
                        fill
                        unoptimized
                        className={`object-cover transition-transform duration-500 ${
                          isThisBeatPlaying ? "scale-105" : ""
                        }`}
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#1A1A1A]/80 via-transparent to-[#1A1A1A]/25"
                    />

                    <div className="absolute inset-x-4 top-4 flex items-center justify-between">
                      <span className="rounded-full bg-[#1A1A1A]/65 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#F2F0E9] backdrop-blur-md">
                        {beat.genre}
                      </span>
                      {isSoldExclusive && (
                        <Badge tone="signal">Sold Exclusive</Badge>
                      )}
                    </div>

                    <div className="absolute inset-x-4 bottom-4 flex items-end justify-between">
                      <div>
                        <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[#F2F0E9]">
                          {beat.title}
                        </h3>
                        <p className="font-mono text-[11px] text-[#F2F0E9]/75">
                          {beat.producer.displayName} · {beat.bpm} BPM · {beat.musicalKey}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => playBeat(beat)}
                        aria-label={isThisBeatPlaying ? `Pause ${beat.title}` : `Play ${beat.title}`}
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer ${
                          isThisBeatPlaying
                            ? "bg-[#CC5833] text-[#F2F0E9]"
                            : "bg-[#F2F0E9] text-[#1A1A1A]"
                        }`}
                      >
                        {isThisBeatPlaying ? (
                          <Pause className="h-4 w-4 fill-current" />
                        ) : (
                          <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Selectable License Tiers */}
                  <div className="p-5">
                    {enabledTiers.length > 0 && (
                      <>
                        <div className="flex flex-wrap gap-1.5">
                          {enabledTiers.map((tier) => {
                            const active = tier.id === selectedTier?.id;
                            return (
                              <button
                                key={tier.id}
                                type="button"
                                disabled={isSoldExclusive}
                                onClick={() =>
                                  setSelectedTierByBeat((prev) => ({
                                    ...prev,
                                    [beat.id]: tier.id,
                                  }))
                                }
                                className={`rounded-full border px-3 py-1 font-mono text-[11px] transition-colors cursor-pointer disabled:opacity-50 ${
                                  active
                                    ? "border-[#2E4036] bg-[#2E4036] text-[#F2F0E9]"
                                    : "border-[#1A1A1A]/12 bg-[#F2F0E9]/70 text-[#1A1A1A]/75 hover:border-[#2E4036]/40"
                                }`}
                              >
                                {TIER_LABEL[tier.tierType]} · {formatDollars(tier.priceCents)}
                              </button>
                            );
                          })}
                        </div>

                        {selectedTier && (
                          <div className="mt-3 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-mono text-[11px] text-[#1A1A1A]/60">
                                {formatTierTerms(selectedTier)}
                              </p>
                              <button
                                type="button"
                                disabled={loadingExplainKey === `${beat.id}:${selectedTier.id}`}
                                onClick={() => void handleExplainTier(beat, selectedTier)}
                                className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#2E4036] hover:text-[#CC5833] disabled:opacity-50 cursor-pointer"
                              >
                                <Sparkles className="h-3 w-3 text-[#CC5833]" />
                                {loadingExplainKey === `${beat.id}:${selectedTier.id}`
                                  ? "Explaining…"
                                  : openExplanationKey === `${beat.id}:${selectedTier.id}`
                                    ? "Hide AI"
                                    : "Explain rights"}
                              </button>
                            </div>

                            {openExplanationKey === `${beat.id}:${selectedTier.id}` &&
                              explanations[`${beat.id}:${selectedTier.id}`] && (
                                <div className="rounded-2xl border border-[#2E4036]/15 bg-[#F2F0E9]/85 p-3.5 text-[12px] text-[#1A1A1A]">
                                  <p className="leading-relaxed">
                                    {
                                      explanations[`${beat.id}:${selectedTier.id}`].explanation
                                        .summary
                                    }
                                  </p>
                                  <div className="mt-2.5 grid gap-2 border-t border-[#1A1A1A]/10 pt-2.5">
                                    <div>
                                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#2E4036]">
                                        Permitted
                                      </p>
                                      <ul className="mt-1 list-disc pl-4 text-[11px] text-[#1A1A1A]/80">
                                        {explanations[
                                          `${beat.id}:${selectedTier.id}`
                                        ].explanation.allowedUses.map((u) => (
                                          <li key={u}>{u}</li>
                                        ))}
                                      </ul>
                                    </div>
                                    <div>
                                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#CC5833]">
                                        Limits
                                      </p>
                                      <ul className="mt-1 list-disc pl-4 text-[11px] text-[#1A1A1A]/80">
                                        {explanations[
                                          `${beat.id}:${selectedTier.id}`
                                        ].explanation.restrictions.map((r) => (
                                          <li key={r}>{r}</li>
                                        ))}
                                      </ul>
                                    </div>
                                    {explanations[`${beat.id}:${selectedTier.id}`].explanation
                                      .priorLeaseNote && (
                                      <p className="font-mono text-[10px] text-[#CC5833]">
                                        {
                                          explanations[`${beat.id}:${selectedTier.id}`]
                                            .explanation.priorLeaseNote
                                        }
                                      </p>
                                    )}
                                  </div>
                                  <p className="mt-2 font-mono text-[9px] text-[#1A1A1A]/50">
                                    {explanations[`${beat.id}:${selectedTier.id}`].disclaimer}
                                  </p>
                                </div>
                              )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="border-t border-[#1A1A1A]/10 px-5 py-4">
                  {isSoldExclusive ? (
                    <Button variant="secondary" size="md" disabled className="w-full">
                      <Lock className="h-3.5 w-3.5" /> Exclusive Rights Sold
                    </Button>
                  ) : beat.producer.stripeOnboarded === false ? (
                    <Button variant="secondary" size="md" disabled className="w-full">
                      <Lock className="h-3.5 w-3.5" /> Producer Payouts Pending
                    </Button>
                  ) : (
                    <Button
                      variant="clay"
                      size="md"
                      isLoading={checkingOutBeatId === beat.id}
                      disabled={!selectedTier}
                      onClick={() => void handleCheckout(beat, selectedTier)}
                      className="w-full"
                    >
                      {user
                        ? `License ${selectedTier ? formatDollars(selectedTier.priceCents) : ""}`
                        : `Sign in to license ${selectedTier ? formatDollars(selectedTier.priceCents) : ""}`}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
