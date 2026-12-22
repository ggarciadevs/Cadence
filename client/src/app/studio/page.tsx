"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BeatUploadForm } from "@/components/studio/BeatUploadForm";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import type { Beat } from "@/types/beat";

function StudioContent() {
  const { user } = useAuth();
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

  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e5ea] pb-6">
        <div>
          <Badge tone="accent">Producer Studio</Badge>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[#1d1d1f]">
            Welcome, {user?.displayName}
          </h1>
          <p className="mt-1 text-[14px] text-[#6e6e73]">
            Contracting legal name: <span className="text-[#1d1d1f]">{user?.legalName}</span>
          </p>
        </div>
      </div>

      <BeatUploadForm onCreated={(beat) => setBeats((prev) => [beat, ...prev])} />

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
          Your Catalog ({beats.length})
        </h2>

        {loadingBeats ? (
          <Card>
            <p className="text-[14px] text-[#6e6e73]">Loading your beats…</p>
          </Card>
        ) : beats.length === 0 ? (
          <Card>
            <p className="text-[14px] text-[#6e6e73]">
              No beats uploaded yet. Use the form above to upload your first track directly to S3.
            </p>
          </Card>
        ) : (
          <div className="grid gap-4">
            {beats.map((beat) => {
              const enabledTiers = beat.licenseTiers.filter((t) => t.isEnabled);
              return (
                <Card
                  key={beat.id}
                  padded={false}
                  className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-4">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#e5e5ea] bg-[#f5f5f7]">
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
                        <h3 className="text-[16px] font-semibold text-[#1d1d1f]">
                          {beat.title}
                        </h3>
                        <Badge
                          tone={
                            beat.status === "PUBLISHED"
                              ? "success"
                              : beat.status === "SOLD_EXCLUSIVE"
                                ? "accent"
                                : "neutral"
                          }
                        >
                          {beat.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[13px] text-[#6e6e73]">
                        {beat.bpm} BPM · {beat.musicalKey} · {beat.genre} ·{" "}
                        {enabledTiers.length} active tier{enabledTiers.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>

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
                </Card>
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
