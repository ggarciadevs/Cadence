"use client";

import { ArrowUpRight, Pause, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BeatUploadForm } from "@/components/studio/BeatUploadForm";
import { ProducerPayoutsCard } from "@/components/studio/ProducerPayoutsCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAudioPlayer } from "@/context/AudioPlayerContext";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import type { Beat } from "@/types/beat";

function StudioContent() {
  const { user } = useAuth();
  const { currentBeat, isPlaying, playBeat } = useAudioPlayer();
  const [beats, setBeats] = useState<Beat[]>([]);
  const [loadingBeats, setLoadingBeats] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ beats: Beat[] }>("/api/beats/mine")
      .then((res) => {
        if (active) setBeats(res.beats);
      })
      .finally(() => {
        if (active) setLoadingBeats(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function toggleStatus(beat: Beat) {
    if (beat.status === "SOLD_EXCLUSIVE") return;
    const nextStatus = beat.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setUpdatingId(beat.id);
    try {
      const res = await apiFetch<{ beat: Beat }>(`/api/beats/${beat.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setBeats((prev) => prev.map((b) => (b.id === beat.id ? res.beat : b)));
    } finally {
      setUpdatingId(null);
    }
  }

  const publishedCount = beats.filter((b) => b.status === "PUBLISHED").length;
  const draftCount = beats.filter((b) => b.status === "DRAFT").length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 px-4 pb-32 pt-28 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1A1A1A]/10 pb-6">
        <div>
          <Badge tone="signal">Producer Studio</Badge>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-[#1A1A1A] sm:text-4xl">
            {user?.displayName}{" "}
            <span className="font-serif italic font-medium text-[#2E4036]">Atelier</span>
          </h1>
          <p className="mt-1 font-mono text-[12px] text-[#1A1A1A]/60">
            Contract legal entity:{" "}
            <span className="font-semibold text-[#2E4036]">{user?.legalName}</span>
          </p>
        </div>

        <Link href="/catalog">
          <Button variant="secondary" size="md">
            View public catalog <ArrowUpRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* Studio Telemetry Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#1A1A1A]/55">
            Published Releases
          </p>
          <p className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[#2E4036]">
            {publishedCount}
          </p>
        </Card>
        <Card className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#1A1A1A]/55">
            Staged Drafts
          </p>
          <p className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[#1A1A1A]">
            {draftCount}
          </p>
        </Card>
        <Card className="bg-[#2E4036] p-5 text-[#F2F0E9] border-[#2E4036]">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#F2F0E9]/70">
            S3 Storage Vault
          </p>
          <p className="mt-2 font-mono text-[14px] font-medium text-[#F2F0E9]">
            us-east-2 · Private Presigned
          </p>
        </Card>
      </div>

      <ProducerPayoutsCard />

      <BeatUploadForm onCreated={(beat) => setBeats((prev) => [beat, ...prev])} />

      <section className="space-y-4">
        <h2 className="font-mono text-[12px] uppercase tracking-wider text-[#2E4036]">
          Your Catalog ({beats.length})
        </h2>

        {loadingBeats ? (
          <Card>
            <p className="text-[14px] text-[#1A1A1A]/65">Loading your beats…</p>
          </Card>
        ) : beats.length === 0 ? (
          <Card>
            <p className="text-[14px] text-[#1A1A1A]/65">
              No beats uploaded yet. Use the release builder above to upload your first track directly to S3.
            </p>
          </Card>
        ) : (
          <div className="divide-y divide-[#1A1A1A]/10 overflow-hidden rounded-[2rem] border border-[#1A1A1A]/10 bg-white/85">
            {beats.map((beat) => {
              const enabledTiers = beat.licenseTiers.filter((t) => t.isEnabled);
              const isPlayingThis = currentBeat?.id === beat.id && isPlaying;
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
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold text-[#1A1A1A]">
                          {beat.title}
                        </h3>
                        <Badge
                          tone={
                            beat.status === "PUBLISHED"
                              ? "success"
                              : beat.status === "SOLD_EXCLUSIVE"
                                ? "signal"
                                : "neutral"
                          }
                        >
                          {beat.status}
                        </Badge>
                      </div>
                      <p className="mt-1 font-mono text-[12px] text-[#1A1A1A]/60">
                        {beat.bpm} BPM · {beat.musicalKey} · {beat.genre} ·{" "}
                        {enabledTiers.length} active tier{enabledTiers.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {beat.availableFiles.hasUntaggedMp3 && <Badge tone="neutral">MP3</Badge>}
                    {beat.availableFiles.hasUntaggedWav && <Badge tone="neutral">WAV</Badge>}
                    {beat.availableFiles.hasStemsZip && <Badge tone="accent">STEMS</Badge>}

                    {beat.status !== "SOLD_EXCLUSIVE" && (
                      <Button
                        variant="secondary"
                        size="sm"
                        isLoading={updatingId === beat.id}
                        onClick={() => void toggleStatus(beat)}
                      >
                        {beat.status === "PUBLISHED" ? "Move to Draft" : "Publish"}
                      </Button>
                    )}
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

export default function StudioPage() {
  return (
    <RequireAuth allowedRole="PRODUCER">
      <StudioContent />
    </RequireAuth>
  );
}
