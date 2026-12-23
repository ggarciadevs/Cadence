"use client";

import { CheckCircle2, Disc3, Lock, UploadCloud } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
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
    hint: "Streamed publicly in catalog (max 25 MB)",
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
  sizeLabel: string | null;
  progress: number | null;
  error: string | null;
}

const INITIAL_UPLOADS: Record<UploadSlot, UploadState> = {
  coverArt: { key: null, fileName: null, sizeLabel: null, progress: null, error: null },
  previewMp3: { key: null, fileName: null, sizeLabel: null, progress: null, error: null },
  untaggedMp3: { key: null, fileName: null, sizeLabel: null, progress: null, error: null },
  untaggedWav: { key: null, fileName: null, sizeLabel: null, progress: null, error: null },
  stemsZip: { key: null, fileName: null, sizeLabel: null, progress: null, error: null },
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BeatUploadForm({ onCreated }: { onCreated: (beat: Beat) => void }) {
  const [title, setTitle] = useState("");
  const [bpm, setBpm] = useState("140");
  const [musicalKey, setMusicalKey] = useState("C Minor");
  const [genre, setGenre] = useState("Trap");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("PUBLISHED");
  const [uploads, setUploads] = useState<Record<UploadSlot, UploadState>>(INITIAL_UPLOADS);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [dragActiveSlot, setDragActiveSlot] = useState<UploadSlot | null>(null);
  const [tiers, setTiers] = useState<TierDraft[]>(INITIAL_TIERS);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
    };
  }, [coverPreviewUrl]);

  const unlocked: Record<LicenseTierType, boolean> = {
    MP3_LEASE: Boolean(uploads.untaggedMp3.key),
    WAV_LEASE: Boolean(uploads.untaggedWav.key),
    STEMS_LEASE: Boolean(uploads.stemsZip.key),
    EXCLUSIVE: Boolean(uploads.untaggedMp3.key || uploads.untaggedWav.key),
  };

  const uploadedCount = Object.values(uploads).filter((u) => Boolean(u.key)).length;
  const unlockedCount = Object.values(unlocked).filter(Boolean).length;

  async function processFileUpload(slot: UploadSlot, file: File) {
    setFormError(null);

    if (slot === "coverArt") {
      if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
      setCoverPreviewUrl(URL.createObjectURL(file));
    }

    const sizeLabel = formatFileSize(file.size);
    setUploads((prev) => ({
      ...prev,
      [slot]: { key: null, fileName: file.name, sizeLabel, progress: 0, error: null },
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
        [slot]: { key, fileName: file.name, sizeLabel, progress: 100, error: null },
      }));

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
        err instanceof ApiError || err instanceof Error ? err.message : "Upload failed";
      setUploads((prev) => ({
        ...prev,
        [slot]: { key: null, fileName: file.name, sizeLabel, progress: null, error: message },
      }));
    }
  }

  function handleFileSelect(slot: UploadSlot, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void processFileUpload(slot, file);
  }

  function handleDragOver(slot: UploadSlot, event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    if (dragActiveSlot !== slot) setDragActiveSlot(slot);
  }

  function handleDragLeave(slot: UploadSlot) {
    if (dragActiveSlot === slot) setDragActiveSlot(null);
  }

  function handleDrop(slot: UploadSlot, event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragActiveSlot(null);
    const file = event.dataTransfer.files?.[0];
    if (file) void processFileUpload(slot, file);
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
      if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
      setCoverPreviewUrl(null);
      setTiers(INITIAL_TIERS);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to save beat.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="rounded-[2.5rem] p-6 sm:p-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#1A1A1A]/10 pb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#CC5833]">
            Direct S3 Ingestion Console
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[#1A1A1A]">
            Master{" "}
            <span className="font-serif italic font-medium text-[#2E4036]">
              Release Builder
            </span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="rounded-full border border-[#1A1A1A]/10 bg-[#F2F0E9] px-3 py-1 text-[#1A1A1A]/75">
            Files: <strong className="text-[#1A1A1A]">{uploadedCount}/5</strong>
          </span>
          <span className="rounded-full border border-[#2E4036]/20 bg-[#2E4036]/10 px-3 py-1 text-[#2E4036]">
            Tiers Unlocked: <strong>{unlockedCount}/4</strong>
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-7">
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
            <label className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#2E4036]">
              Genre
            </label>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="h-11 rounded-2xl border border-[#1A1A1A]/12 bg-[#F2F0E9]/60 px-3.5 text-[14px] text-[#1A1A1A] focus:border-[#2E4036] focus:bg-white focus:outline-none"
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
            <label className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#2E4036]">
              Musical key
            </label>
            <select
              value={musicalKey}
              onChange={(e) => setMusicalKey(e.target.value)}
              className="h-11 rounded-2xl border border-[#1A1A1A]/12 bg-[#F2F0E9]/60 px-3.5 text-[14px] text-[#1A1A1A] focus:border-[#2E4036] focus:bg-white focus:outline-none"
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
              { value: "PUBLISHED", label: "Publish Now", description: "Live on catalog" },
              { value: "DRAFT", label: "Save Draft", description: "Only visible to you" },
            ]}
          />
        </div>

        <div className="border-t border-[#1A1A1A]/10 pt-6">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#2E4036]">
            01 · Direct-to-S3 Audio &amp; Cover Dropzones
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FILE_SLOTS.map(({ slot, label, accept, required, hint }) => {
              const state = uploads[slot];
              const isUploading = state.progress !== null && state.progress < 100 && !state.error;
              const isDragging = dragActiveSlot === slot;
              return (
                <label
                  key={slot}
                  onDragOver={(e) => handleDragOver(slot, e)}
                  onDragLeave={() => handleDragLeave(slot)}
                  onDrop={(e) => handleDrop(slot, e)}
                  className={`group flex cursor-pointer flex-col justify-between rounded-[1.5rem] border border-dashed p-4 transition-all ${
                    isDragging
                      ? "border-[#CC5833] bg-[#CC5833]/8"
                      : state.key
                        ? "border-[#2E4036]/40 bg-[#2E4036]/[0.05]"
                        : "border-[#1A1A1A]/20 bg-[#F2F0E9]/50 hover:border-[#CC5833]/60 hover:bg-[#CC5833]/[0.04]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#1A1A1A]">
                        {label}
                      </span>
                      {state.key ? (
                        <Badge tone="success">Uploaded</Badge>
                      ) : required ? (
                        <Badge tone="signal">Required</Badge>
                      ) : (
                        <Badge tone="neutral">Optional</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-[12px] text-[#1A1A1A]/60">{hint}</p>
                  </div>

                  {slot === "coverArt" && coverPreviewUrl && (
                    <div className="mt-3 overflow-hidden rounded-xl border border-[#1A1A1A]/10">
                      {/* Local blob URL preview before upload completion */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={coverPreviewUrl}
                        alt="Selected cover art preview"
                        className="h-24 w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="mt-4 border-t border-[#1A1A1A]/10 pt-3">
                    <input
                      type="file"
                      accept={accept}
                      onChange={(e) => handleFileSelect(slot, e)}
                      className="sr-only"
                    />
                    {isUploading ? (
                      <div className="space-y-1.5">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A1A1A]/10">
                          <div
                            className="h-full bg-[#CC5833] transition-all"
                            style={{ width: `${state.progress}%` }}
                          />
                        </div>
                        <p className="font-mono text-[11px] text-[#1A1A1A]/70">
                          Uploading {state.progress}% · {state.sizeLabel}
                        </p>
                      </div>
                    ) : state.error ? (
                      <p className="text-[12px] text-[#CC5833]">{state.error}</p>
                    ) : state.fileName ? (
                      <p className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#2E4036]">
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{state.fileName}</span>
                        </span>
                        <span className="shrink-0 opacity-70">{state.sizeLabel}</span>
                      </p>
                    ) : (
                      <span className="flex items-center gap-2 font-mono text-[11px] text-[#1A1A1A]/65 group-hover:text-[#CC5833]">
                        <UploadCloud className="h-4 w-4" />
                        <span>Drop file or browse</span>
                      </span>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="border-t border-[#1A1A1A]/10 pt-6">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#2E4036]">
            02 · File-Gated License Tiers
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {tiers.map((tier) => {
              const isUnlocked = unlocked[tier.tierType];
              return (
                <div
                  key={tier.tierType}
                  className={`rounded-[1.5rem] border p-4 transition-all ${
                    isUnlocked
                      ? "border-[#2E4036]/25 bg-white shadow-sm"
                      : "bg-locked-stripes border-[#1A1A1A]/10 bg-[#E8E5DC]/50 opacity-60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {isUnlocked ? (
                        <Disc3 className="h-4 w-4 text-[#2E4036]" />
                      ) : (
                        <Lock className="h-4 w-4 text-[#1A1A1A]/45" />
                      )}
                      <div>
                        <p className="text-[14px] font-semibold text-[#1A1A1A]">{tier.label}</p>
                        <p className="text-[12px] text-[#1A1A1A]/60">{tier.requirementHint}</p>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 font-mono text-[11px] uppercase text-[#2E4036]">
                      <input
                        type="checkbox"
                        disabled={!isUnlocked}
                        checked={isUnlocked && tier.isEnabled}
                        onChange={(e) =>
                          updateTier(tier.tierType, { isEnabled: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#CC5833]"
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
            className="rounded-2xl border border-[#CC5833]/35 bg-[#CC5833]/10 px-4 py-2.5 text-[13px] text-[#CC5833]"
          >
            {formError}
          </div>
        )}

        <div className="flex justify-end">
          <Button type="submit" variant="clay" size="lg" isLoading={submitting}>
            {status === "PUBLISHED" ? "Publish beat to catalog" : "Save draft"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
