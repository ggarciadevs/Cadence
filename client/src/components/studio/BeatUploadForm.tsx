"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { ApiError, apiFetch } from "@/lib/api";
import { uploadFileToS3 } from "@/lib/uploads";
import type { Beat, LicenseTierType, UploadSlot } from "@/types/beat";

interface SlotConfig {
  slot: UploadSlot;
  label: string;
  accept: string;
  required?: boolean;
  hint: string;
}

const FILE_SLOTS: SlotConfig[] = [
  {
    slot: "coverArt",
    label: "Cover Art",
    accept: "image/jpeg,image/png,image/webp",
    required: true,
    hint: "JPG, PNG, or WebP (max 5 MB)",
  },
  {
    slot: "previewMp3",
    label: "Tagged Preview MP3",
    accept: "audio/mpeg,.mp3",
    required: true,
    hint: "Played publicly on the marketplace (max 25 MB)",
  },
  {
    slot: "untaggedMp3",
    label: "Untagged Master MP3",
    accept: "audio/mpeg,.mp3",
    hint: "Unlocks MP3 Lease (max 25 MB)",
  },
  {
    slot: "untaggedWav",
    label: "Untagged Master WAV",
    accept: "audio/wav,audio/x-wav,.wav",
    hint: "Unlocks WAV Lease (max 150 MB)",
  },
  {
    slot: "stemsZip",
    label: "Trackout Stems ZIP",
    accept: "application/zip,.zip",
    hint: "Unlocks Stems Lease (max 500 MB)",
  },
];

interface TierDraft {
  tierType: LicenseTierType;
  label: string;
  requirementHint: string;
  priceDollars: string;
  streamLimit: string;
  termYears: string;
  isEnabled: boolean;
}

const INITIAL_TIERS: TierDraft[] = [
  {
    tierType: "MP3_LEASE",
    label: "MP3 Lease",
    requirementHint: "Requires Untagged MP3",
    priceDollars: "29.99",
    streamLimit: "50000",
    termYears: "2",
    isEnabled: false,
  },
  {
    tierType: "WAV_LEASE",
    label: "WAV Lease",
    requirementHint: "Requires Untagged WAV",
    priceDollars: "49.99",
    streamLimit: "250000",
    termYears: "5",
    isEnabled: false,
  },
  {
    tierType: "STEMS_LEASE",
    label: "Stems Lease",
    requirementHint: "Requires Trackout Stems ZIP",
    priceDollars: "99.99",
    streamLimit: "500000",
    termYears: "10",
    isEnabled: false,
  },
  {
    tierType: "EXCLUSIVE",
    label: "Exclusive Rights",
    requirementHint: "Requires Untagged MP3 or WAV",
    priceDollars: "499.00",
    streamLimit: "",
    termYears: "",
    isEnabled: false,
  },
];

const GENRES = ["Trap", "Hip-Hop", "R&B", "Pop", "Drill", "Afrobeats", "Lo-Fi"];
const MUSICAL_KEYS = [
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

interface UploadState {
  key: string | null;
  fileName: string | null;
  progress: number | null;
  error: string | null;
}

const INITIAL_UPLOADS: Record<UploadSlot, UploadState> = {
  coverArt: { key: null, fileName: null, progress: null, error: null },
  previewMp3: { key: null, fileName: null, progress: null, error: null },
  untaggedMp3: { key: null, fileName: null, progress: null, error: null },
  untaggedWav: { key: null, fileName: null, progress: null, error: null },
  stemsZip: { key: null, fileName: null, progress: null, error: null },
};

export function BeatUploadForm({ onCreated }: { onCreated: (beat: Beat) => void }) {
  const [title, setTitle] = useState("");
  const [bpm, setBpm] = useState("140");
  const [musicalKey, setMusicalKey] = useState("C Minor");
  const [genre, setGenre] = useState("Trap");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("PUBLISHED");
  const [uploads, setUploads] = useState<Record<UploadSlot, UploadState>>(INITIAL_UPLOADS);
  const [tiers, setTiers] = useState<TierDraft[]>(INITIAL_TIERS);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const unlocked: Record<LicenseTierType, boolean> = {
    MP3_LEASE: Boolean(uploads.untaggedMp3.key),
    WAV_LEASE: Boolean(uploads.untaggedWav.key),
    STEMS_LEASE: Boolean(uploads.stemsZip.key),
    EXCLUSIVE: Boolean(uploads.untaggedMp3.key || uploads.untaggedWav.key),
  };

  async function handleFileSelect(slot: UploadSlot, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setFormError(null);
    setUploads((prev) => ({
      ...prev,
      [slot]: { key: null, fileName: file.name, progress: 0, error: null },
    }));

    try {
      const key = await uploadFileToS3({
        slot,
        file,
        onProgress: (percent) => {
          setUploads((prev) => ({
            ...prev,
            [slot]: { ...prev[slot], progress: percent },
          }));
        },
      });

      setUploads((prev) => ({
        ...prev,
        [slot]: { key, fileName: file.name, progress: 100, error: null },
      }));

      // Automatically enable the matching tier when a producer uploads its file.
      setTiers((prev) =>
        prev.map((tier) => {
          if (slot === "untaggedMp3" && tier.tierType === "MP3_LEASE") {
            return { ...tier, isEnabled: true };
          }
          if (slot === "untaggedWav" && tier.tierType === "WAV_LEASE") {
            return { ...tier, isEnabled: true };
          }
          if (slot === "stemsZip" && tier.tierType === "STEMS_LEASE") {
            return { ...tier, isEnabled: true };
          }
          return tier;
        }),
      );
    } catch (err) {
      const message =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Upload failed";
      setUploads((prev) => ({
        ...prev,
        [slot]: { key: null, fileName: file.name, progress: null, error: message },
      }));
    }
  }

  function updateTier(tierType: LicenseTierType, patch: Partial<TierDraft>) {
    setTiers((prev) =>
      prev.map((t) => (t.tierType === tierType ? { ...t, ...patch } : t)),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!uploads.coverArt.key || !uploads.previewMp3.key) {
      setFormError("Cover Art and Tagged Preview MP3 are required.");
      return;
    }

    if (!uploads.untaggedMp3.key && !uploads.untaggedWav.key) {
      setFormError("Upload at least one deliverable audio file (Untagged MP3 or WAV).");
      return;
    }

    const formattedTiers = tiers.map((tier) => {
      const dollars = Number.parseFloat(tier.priceDollars);
      const priceCents = Number.isFinite(dollars) ? Math.round(dollars * 100) : 0;
      const isAvailable = unlocked[tier.tierType];

      return {
        tierType: tier.tierType,
        priceCents: Math.max(priceCents, 100),
        streamLimit: tier.streamLimit.trim()
          ? Number.parseInt(tier.streamLimit, 10)
          : null,
        termYears: tier.termYears.trim() ? Number.parseInt(tier.termYears, 10) : null,
        isEnabled: isAvailable ? tier.isEnabled : false,
      };
    });

    setSubmitting(true);
    try {
      const res = await apiFetch<{ beat: Beat }>("/api/beats", {
        method: "POST",
        body: JSON.stringify({
          title,
          bpm: Number.parseInt(bpm, 10),
          musicalKey,
          genre,
          status,
          coverArtKey: uploads.coverArt.key,
          previewMp3Key: uploads.previewMp3.key,
          untaggedMp3Key: uploads.untaggedMp3.key,
          untaggedWavKey: uploads.untaggedWav.key,
          stemsZipKey: uploads.stemsZip.key,
          tiers: formattedTiers,
        }),
      });

      onCreated(res.beat);
      setTitle("");
      setBpm("140");
      setUploads(INITIAL_UPLOADS);
      setTiers(INITIAL_TIERS);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to save beat.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <div className="mb-6">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
          Upload New Beat
        </h2>
        <p className="mt-1 text-[14px] text-[#6e6e73]">
          Files upload straight to S3. License tiers unlock automatically as you attach deliverables.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <Input
              label="Beat title"
              placeholder="e.g. Midnight Skyline"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              minLength={2}
            />
          </div>

          <Input
            label="BPM"
            type="number"
            min={40}
            max={260}
            value={bpm}
            onChange={(e) => setBpm(e.target.value)}
            required
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-medium text-[#1d1d1f]">Genre</label>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="h-11 rounded-xl border border-[#e5e5ea] bg-white px-3 text-[15px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
            >
              {GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-medium text-[#1d1d1f]">Musical key</label>
            <select
              value={musicalKey}
              onChange={(e) => setMusicalKey(e.target.value)}
              className="h-11 rounded-xl border border-[#e5e5ea] bg-white px-3 text-[15px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
            >
              {MUSICAL_KEYS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <SegmentedControl<"PUBLISHED" | "DRAFT">
            label="Visibility"
            value={status}
            onChange={setStatus}
            options={[
              { value: "PUBLISHED", label: "Publish Now", description: "Live on marketplace" },
              { value: "DRAFT", label: "Save Draft", description: "Only visible to you" },
            ]}
          />
        </div>

        <div className="border-t border-[#e5e5ea] pt-6">
          <h3 className="text-[15px] font-semibold text-[#1d1d1f]">1. Audio &amp; Cover Files</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FILE_SLOTS.map(({ slot, label, accept, required, hint }) => {
              const state = uploads[slot];
              const isUploading = state.progress !== null && state.progress < 100 && !state.error;
              return (
                <label
                  key={slot}
                  className="flex cursor-pointer flex-col justify-between rounded-xl border border-[#e5e5ea] bg-[#fbfbfd] p-4 transition-colors hover:border-[#0071e3]/50"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#1d1d1f]">
                        {label}
                      </span>
                      {state.key ? (
                        <Badge tone="success">Uploaded</Badge>
                      ) : required ? (
                        <Badge tone="accent">Required</Badge>
                      ) : (
                        <Badge tone="neutral">Optional</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-[12px] text-[#6e6e73]">{hint}</p>
                  </div>

                  <div className="mt-3">
                    <input
                      type="file"
                      accept={accept}
                      onChange={(e) => void handleFileSelect(slot, e)}
                      className="sr-only"
                    />
                    {isUploading ? (
                      <div className="space-y-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e5e5ea]">
                          <div
                            className="h-full bg-[#0071e3] transition-all"
                            style={{ width: `${state.progress}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-[#6e6e73]">Uploading {state.progress}%</p>
                      </div>
                    ) : state.error ? (
                      <p className="text-[12px] text-[#ff3b30]">{state.error}</p>
                    ) : state.fileName ? (
                      <p className="truncate text-[12px] font-medium text-[#1d1d1f]">
                        {state.fileName}
                      </p>
                    ) : (
                      <span className="text-[12px] font-medium text-[#0071e3]">
                        Choose file…
                      </span>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="border-t border-[#e5e5ea] pt-6">
          <h3 className="text-[15px] font-semibold text-[#1d1d1f]">
            2. License Tiers (Unlocked by Uploaded Files)
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {tiers.map((tier) => {
              const isUnlocked = unlocked[tier.tierType];
              return (
                <div
                  key={tier.tierType}
                  className={`rounded-xl border p-4 transition-opacity ${
                    isUnlocked
                      ? "border-[#e5e5ea] bg-white"
                      : "border-[#e5e5ea] bg-[#f5f5f7]/70 opacity-60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[14px] font-semibold text-[#1d1d1f]">{tier.label}</p>
                      <p className="text-[12px] text-[#6e6e73]">{tier.requirementHint}</p>
                    </div>
                    <label className="flex items-center gap-2 text-[13px] font-medium text-[#1d1d1f]">
                      <input
                        type="checkbox"
                        disabled={!isUnlocked}
                        checked={isUnlocked && tier.isEnabled}
                        onChange={(e) =>
                          updateTier(tier.tierType, { isEnabled: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#0071e3]"
                      />
                      {isUnlocked ? "Enabled" : "Locked"}
                    </label>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <Input
                      label="Price ($)"
                      type="number"
                      step="0.01"
                      min="1"
                      disabled={!isUnlocked || !tier.isEnabled}
                      value={tier.priceDollars}
                      onChange={(e) =>
                        updateTier(tier.tierType, { priceDollars: e.target.value })
                      }
                    />
                    <Input
                      label="Streams"
                      type="number"
                      placeholder="Unlimited"
                      disabled={!isUnlocked || !tier.isEnabled}
                      value={tier.streamLimit}
                      onChange={(e) =>
                        updateTier(tier.tierType, { streamLimit: e.target.value })
                      }
                    />
                    <Input
                      label="Years"
                      type="number"
                      placeholder="Perpetual"
                      disabled={!isUnlocked || !tier.isEnabled}
                      value={tier.termYears}
                      onChange={(e) =>
                        updateTier(tier.tierType, { termYears: e.target.value })
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-[#ff3b30]/25 bg-[#ff3b30]/8 px-3.5 py-2.5 text-[13px] text-[#ff3b30]"
          >
            {formError}
          </div>
        )}

        <div className="flex justify-end">
          <Button type="submit" size="lg" isLoading={submitting}>
            {status === "PUBLISHED" ? "Publish Beat" : "Save Draft"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
