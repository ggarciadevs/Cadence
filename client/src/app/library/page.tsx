"use client";

import {
  ArrowRight,
  Download,
  FileText,
  Pause,
  Play,
  ShieldCheck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { CheckoutBanner } from "@/components/orders/CheckoutBanner";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAudioPlayer } from "@/context/AudioPlayerContext";
import { useAuth } from "@/context/AuthContext";
import { ApiError, apiFetch } from "@/lib/api";
import type { Beat } from "@/types/beat";
import type { CompletedOrder, OrderDownloads } from "@/types/order";

function formatDate(iso: string | null): string {
  if (!iso) return "Perpetual";
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function LibraryContent() {
  const { user } = useAuth();
  const { currentBeat, isPlaying, playBeat } = useAudioPlayer();

  const [orders, setOrders] = useState<CompletedOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [recentBeats, setRecentBeats] = useState<Beat[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [downloadingOrderId, setDownloadingOrderId] = useState<string | null>(null);
  const [downloadsByOrder, setDownloadsByOrder] = useState<Record<string, OrderDownloads>>({});
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let retryTimer: number | null = null;

    async function loadOrders(attempt = 0) {
      try {
        const res = await apiFetch<{ orders: CompletedOrder[] }>("/api/orders/mine");
        if (!active) return;
        setOrders(res.orders);
        setLoadingOrders(false);

        // If user just returned from Stripe Checkout and webhook is still finishing, re-poll briefly.
        if (
          window.location.search.includes("checkout=success") &&
          attempt < 4
        ) {
          retryTimer = window.setTimeout(() => {
            void loadOrders(attempt + 1);
          }, 1500);
        }
      } catch {
        if (active) setLoadingOrders(false);
      }
    }

    void loadOrders();

    apiFetch<{ beats: Beat[] }>("/api/beats")
      .then((res) => {
        if (active) setRecentBeats(res.beats.slice(0, 6));
      })
      .finally(() => {
        if (active) setLoadingFeed(false);
      });

    return () => {
      active = false;
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, []);

  async function unlockDownloads(orderId: string) {
    setDownloadError(null);
    setDownloadingOrderId(orderId);
    try {
      const res = await apiFetch<{ downloads: OrderDownloads }>(
        `/api/orders/${orderId}/downloads`,
      );
      setDownloadsByOrder((prev) => ({ ...prev, [orderId]: res.downloads }));
    } catch (err) {
      setDownloadError(
        err instanceof ApiError ? err.message : "Could not generate download links.",
      );
    } finally {
      setDownloadingOrderId(null);
    }
  }

  const contractsCount = orders.filter((o) => Boolean(o.contract)).length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 px-4 pb-32 pt-28 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1A1A1A]/10 pb-6">
        <div>
          <Badge tone="accent">Artist Library</Badge>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-[#1A1A1A] sm:text-4xl">
            {user?.displayName}{" "}
            <span className="font-serif italic font-medium text-[#2E4036]">Vault</span>
          </h1>
          <p className="mt-1 font-mono text-[12px] text-[#1A1A1A]/60">
            Contracting legal party:{" "}
            <span className="font-semibold text-[#2E4036]">{user?.legalName}</span>
          </p>
        </div>

        <Link href="/catalog">
          <Button variant="clay" size="md">
            Browse Beat Catalog <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      <CheckoutBanner expected="success" />

      {downloadError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#CC5833]/35 bg-[#CC5833]/10 px-4 py-3 text-[13px] text-[#CC5833]"
        >
          {downloadError}
        </div>
      )}

      {/* Artist Telemetry Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#1A1A1A]/55">
            Active Licenses
          </p>
          <p className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[#2E4036]">
            {orders.filter((o) => !o.isExpired).length}
          </p>
        </Card>
        <Card className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#1A1A1A]/55">
            Signed PDF Contracts
          </p>
          <p className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[#1A1A1A]">
            {contractsCount}
          </p>
        </Card>
        <Card className="bg-[#2E4036] p-5 text-[#F2F0E9] border-[#2E4036]">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#F2F0E9]/70">
            Contract Party Identity
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-[15px] font-medium">
            <ShieldCheck className="h-4 w-4 text-[#CC5833]" />
            <span>{user?.legalName}</span>
          </p>
        </Card>
      </div>

      {/* Licensed Beats & Contracts Vault */}
      <section className="space-y-4">
        <h2 className="font-mono text-[12px] uppercase tracking-wider text-[#2E4036]">
          Licensed Masters &amp; PDF Agreements ({orders.length})
        </h2>

        {loadingOrders ? (
          <Card>
            <p className="text-[14px] text-[#1A1A1A]/65">Loading your licensed beats…</p>
          </Card>
        ) : orders.length === 0 ? (
          <Card className="rounded-[2.5rem]">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#CC5833]">
                  Empty Vault
                </p>
                <h3 className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-[#1A1A1A]">
                  No licensed beats yet
                </h3>
                <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-[#1A1A1A]/65">
                  License any beat from the catalog via Stripe Checkout to unlock untagged
                  audio deliverables and your signed PDF contract here.
                </p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F2F0E9] text-[#2E4036]">
                <FileText className="h-5 w-5" />
              </div>
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const dl = downloadsByOrder[order.id];
              return (
                <Card key={order.id} className="rounded-[2rem] p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-4">
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-[#1A1A1A]/10 bg-[#F2F0E9]">
                        {order.beat.coverArtUrl && (
                          <Image
                            src={order.beat.coverArtUrl}
                            alt={order.beat.title}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[16px] font-semibold text-[#1A1A1A]">
                            {order.beat.title}
                          </h3>
                          <Badge tone={order.licenseTier.tierType === "EXCLUSIVE" ? "signal" : "accent"}>
                            {order.licenseTier.tierType}
                          </Badge>
                          {order.contract?.hasPriorActiveLeases && (
                            <Badge tone="neutral">Prior-Lease Clause</Badge>
                          )}
                          {order.isExpired && <Badge tone="signal">Expired</Badge>}
                        </div>
                        <p className="mt-1 font-mono text-[12px] text-[#1A1A1A]/60">
                          {order.beat.producer.displayName} · Paid $
                          {(order.amountPaidCents / 100).toFixed(2)} · Expires:{" "}
                          {formatDate(order.licenseExpiresAt)}
                        </p>
                      </div>
                    </div>

                    {!order.isExpired && !dl && (
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={downloadingOrderId === order.id}
                        onClick={() => void unlockDownloads(order.id)}
                      >
                        <Download className="h-3.5 w-3.5" /> Prepare Downloads
                      </Button>
                    )}
                  </div>

                  {dl && (
                    <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#1A1A1A]/10 pt-4">
                      {dl.contractPdfUrl && (
                        <a
                          href={dl.contractPdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-[#2E4036] bg-[#2E4036] px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-wider text-[#F2F0E9] hover:bg-[#1A1A1A]"
                        >
                          <FileText className="h-3.5 w-3.5" /> Signed PDF Contract
                        </a>
                      )}
                      {dl.untaggedMp3Url && (
                        <a
                          href={dl.untaggedMp3Url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-[#1A1A1A]/15 bg-[#F2F0E9] px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-wider text-[#1A1A1A] hover:bg-[#E8E5DC]"
                        >
                          <Download className="h-3.5 w-3.5" /> Untagged MP3
                        </a>
                      )}
                      {dl.untaggedWavUrl && (
                        <a
                          href={dl.untaggedWavUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-[#1A1A1A]/15 bg-[#F2F0E9] px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-wider text-[#1A1A1A] hover:bg-[#E8E5DC]"
                        >
                          <Download className="h-3.5 w-3.5" /> Lossless WAV
                        </a>
                      )}
                      {dl.stemsZipUrl && (
                        <a
                          href={dl.stemsZipUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-[#CC5833] bg-[#CC5833] px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-wider text-[#F2F0E9] hover:bg-[#2E4036]"
                        >
                          <Download className="h-3.5 w-3.5" /> Trackout Stems ZIP
                        </a>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Audition Live Catalog Shelf */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-[12px] uppercase tracking-wider text-[#2E4036]">
            Fresh on Cadence ({recentBeats.length})
          </h2>
          <Link
            href="/catalog"
            className="font-mono text-[11px] uppercase tracking-wider text-[#CC5833] hover:underline"
          >
            Open full filter console →
          </Link>
        </div>

        {loadingFeed ? (
          <Card>
            <p className="text-[14px] text-[#1A1A1A]/65">Loading marketplace previews…</p>
          </Card>
        ) : recentBeats.length === 0 ? (
          <Card>
            <p className="text-[14px] text-[#1A1A1A]/65">
              No beats published yet. Check back soon or invite a producer to upload in Studio.
            </p>
          </Card>
        ) : (
          <div className="divide-y divide-[#1A1A1A]/10 overflow-hidden rounded-[2rem] border border-[#1A1A1A]/10 bg-white/85">
            {recentBeats.map((beat) => {
              const isPlayingThis = currentBeat?.id === beat.id && isPlaying;
              const lowestPrice = beat.licenseTiers
                .filter((t) => t.isEnabled)
                .map((t) => t.priceCents)
                .sort((a, b) => a - b)[0];

              return (
                <div
                  key={beat.id}
                  className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => playBeat(beat)}
                      aria-label={isPlayingThis ? `Pause ${beat.title}` : `Play ${beat.title}`}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 cursor-pointer ${
                        isPlayingThis
                          ? "bg-[#CC5833] text-[#F2F0E9]"
                          : "bg-[#2E4036] text-[#F2F0E9]"
                      }`}
                    >
                      {isPlayingThis ? (
                        <Pause className="h-4 w-4 fill-current" />
                      ) : (
                        <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                      )}
                    </button>

                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[#1A1A1A]/10 bg-[#F2F0E9]">
                      {beat.coverArtUrl && (
                        <Image
                          src={beat.coverArtUrl}
                          alt={beat.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-[15px] font-semibold text-[#1A1A1A]">
                          {beat.title}
                        </h3>
                        {beat.status === "SOLD_EXCLUSIVE" && (
                          <Badge tone="signal">Sold Exclusive</Badge>
                        )}
                      </div>
                      <p className="mt-1 font-mono text-[12px] text-[#1A1A1A]/60">
                        {beat.producer.displayName} · {beat.bpm} BPM · {beat.musicalKey} ·{" "}
                        {beat.genre}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {lowestPrice && (
                      <span className="font-mono text-[12px] font-semibold text-[#2E4036]">
                        From ${(lowestPrice / 100).toFixed(2)}
                      </span>
                    )}
                    <Link href="/catalog">
                      <Button variant="secondary" size="sm">
                        Inspect Tiers
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function LibraryPage() {
  return (
    <RequireAuth allowedRole="ARTIST">
      <LibraryContent />
    </RequireAuth>
  );
}
