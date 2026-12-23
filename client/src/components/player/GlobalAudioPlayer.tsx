"use client";

import { Pause, Play, Volume2, X } from "lucide-react";
import Image from "next/image";
import type { MouseEvent } from "react";
import { useAudioPlayer } from "@/context/AudioPlayerContext";

// Deterministic decorative waveform heights (36 bars) so SSR/CSR always agree.
const WAVEFORM_BARS = [
  28, 44, 62, 38, 78, 92, 54, 40, 70, 88, 64, 48, 82, 96, 58, 42, 74, 86, 52, 36,
  68, 90, 76, 46, 62, 84, 50, 38, 72, 94, 60, 44, 66, 52, 38, 26,
];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function GlobalAudioPlayer() {
  const {
    currentBeat,
    isPlaying,
    isLoadingAudio,
    currentTime,
    duration,
    audioError,
    togglePlayPause,
    seekTo,
    closePlayer,
  } = useAudioPlayer();

  if (!currentBeat) return null;

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  function handleWaveformClick(event: MouseEvent<HTMLDivElement>) {
    if (duration <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    seekTo(ratio * duration);
  }

  return (
    <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto flex w-full max-w-4xl flex-col gap-3 rounded-[2rem] border border-white/15 bg-[#1A1A1A]/95 px-5 py-3.5 text-[#F2F0E9] shadow-[0_20px_50px_rgba(26,26,26,0.35)] backdrop-blur-xl sm:flex-row sm:items-center sm:gap-5">
        {/* Track meta */}
        <div className="flex min-w-0 items-center gap-3.5 sm:w-56">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#2E4036]">
            {currentBeat.coverArtUrl && (
              <Image
                src={currentBeat.coverArtUrl}
                alt={currentBeat.title}
                fill
                unoptimized
                className="object-cover"
              />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold tracking-[-0.01em] text-[#F2F0E9]">
              {currentBeat.title}
            </p>
            <p className="truncate font-mono text-[10px] uppercase tracking-wider text-[#F2F0E9]/60">
              {currentBeat.producer.displayName} · {currentBeat.bpm} BPM
            </p>
          </div>
        </div>

        {/* Transport + Waveform scrubber */}
        <div className="flex flex-1 items-center gap-3.5">
          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? "Pause preview" : "Play preview"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#CC5833] text-[#F2F0E9] transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            {isLoadingAudio ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5 fill-current" />
            )}
          </button>

          <div className="flex flex-1 flex-col gap-1">
            <div
              role="slider"
              tabIndex={0}
              aria-label="Seek preview audio"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              onClick={handleWaveformClick}
              className="flex h-8 cursor-pointer items-center gap-[3px]"
            >
              {WAVEFORM_BARS.map((heightPct, idx) => {
                const barProgress = (idx + 1) / WAVEFORM_BARS.length;
                const active = barProgress <= progress;
                return (
                  <span
                    key={idx}
                    style={{ height: `${Math.max(22, heightPct)}%` }}
                    className={`flex-1 rounded-full transition-colors ${
                      active ? "bg-[#CC5833]" : "bg-white/20 hover:bg-white/35"
                    }`}
                  />
                );
              })}
            </div>
            {audioError && (
              <p className="font-mono text-[10px] text-[#CC5833]">{audioError}</p>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-1.5 font-mono text-[11px] text-[#F2F0E9]/70">
            <Volume2 className="h-3.5 w-3.5 text-[#F2F0E9]/45" />
            <span>
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={closePlayer}
          aria-label="Close audio player"
          className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#F2F0E9]/55 hover:bg-white/10 hover:text-[#F2F0E9] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
