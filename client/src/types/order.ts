import type { BeatStatus, LicenseTierType } from "@/types/beat";

export interface CompletedOrder {
  id: string;
  amountPaidCents: number;
  status: "COMPLETED";
  licenseExpiresAt: string | null;
  isExpired: boolean;
  createdAt: string;
  beat: {
    id: string;
    title: string;
    bpm: number;
    musicalKey: string;
    genre: string;
    status: BeatStatus;
    coverArtUrl: string | null;
    producer: {
      id: string;
      displayName: string;
    };
    availableFiles: {
      hasUntaggedMp3: boolean;
      hasUntaggedWav: boolean;
      hasStemsZip: boolean;
    };
  };
  licenseTier: {
    id: string;
    tierType: LicenseTierType;
    streamLimit: number | null;
    termYears: number | null;
  };
  contract: {
    id: string;
    hasPriorActiveLeases: boolean;
    createdAt: string;
  } | null;
}

export interface OrderDownloads {
  contractPdfUrl: string | null;
  untaggedMp3Url: string | null;
  untaggedWavUrl: string | null;
  stemsZipUrl: string | null;
}
