"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Beat } from "@/types/beat";

interface AudioPlayerContextValue {
  currentBeat: Beat | null;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  currentTime: number;
  duration: number;
  audioError: string | null;
  playBeat: (beat: Beat) => void;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => void;
  closePlayer: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | undefined>(undefined);

export function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentBeatIdRef = useRef<string | null>(null);

  const [currentBeat, setCurrentBeat] = useState<Beat | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const onLoadedMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setIsLoadingAudio(false);
    };
    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onEnded = () => setIsPlaying(false);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      setIsLoadingAudio(false);
      setIsPlaying(false);
      setAudioError("Could not load preview audio stream.");
    };

    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("error", onError);

    return () => {
      audio.pause();
      audio.src = "";
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("error", onError);
    };
  }, []);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentBeatIdRef.current) return;

    if (audio.paused) {
      void audio.play().catch(() => {
        setAudioError("Playback was blocked by the browser.");
      });
    } else {
      audio.pause();
    }
  }, []);

  const playBeat = useCallback(
    (beat: Beat) => {
      const audio = audioRef.current;
      if (!audio) return;

      if (!beat.previewMp3Url) {
        setCurrentBeat(beat);
        setAudioError("Preview audio is unavailable for this beat.");
        return;
      }

      if (currentBeatIdRef.current === beat.id) {
        togglePlayPause();
        return;
      }

      currentBeatIdRef.current = beat.id;
      setCurrentBeat(beat);
      setAudioError(null);
      setCurrentTime(0);
      setDuration(0);
      setIsLoadingAudio(true);

      audio.src = beat.previewMp3Url;
      audio.currentTime = 0;
      void audio.play().catch(() => {
        setIsLoadingAudio(false);
        setIsPlaying(false);
      });
    },
    [togglePlayPause],
  );

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, Math.min(seconds, audio.duration || 0));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const closePlayer = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = "";
    }
    currentBeatIdRef.current = null;
    setCurrentBeat(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioError(null);
  }, []);

  return (
    <AudioPlayerContext.Provider
      value={{
        currentBeat,
        isPlaying,
        isLoadingAudio,
        currentTime,
        duration,
        audioError,
        playBeat,
        togglePlayPause,
        seekTo,
        closePlayer,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer(): AudioPlayerContextValue {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error("useAudioPlayer must be used inside AudioPlayerProvider");
  }
  return ctx;
}
