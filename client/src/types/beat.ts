export type BeatStatus = "DRAFT" | "PUBLISHED" | "SOLD_EXCLUSIVE";

export type LicenseTierType =
  | "MP3_LEASE"
  | "WAV_LEASE"
  | "STEMS_LEASE"
  | "EXCLUSIVE";

export type UploadSlot =
  | "coverArt"
  | "previewMp3"
  | "untaggedMp3"
  | "untaggedWav"
  | "stemsZip";

export interface LicenseTier {
  id: string;
  tierType: LicenseTierType;
  priceCents: number;
  streamLimit: number | null;
  termYears: number | null;
  isEnabled: boolean;
}

export interface Beat {
  id: string;
  title: string;
  bpm: number;
  musicalKey: string;
  genre: string;
  status: BeatStatus;
  coverArtUrl: string | null;
  previewMp3Url: string | null;
  availableFiles: {
    hasUntaggedMp3: boolean;
    hasUntaggedWav: boolean;
    hasStemsZip: boolean;
  };
  producer: {
    id: string;
    displayName: string;
    stripeOnboarded?: boolean;
  };
  licenseTiers: LicenseTier[];
  createdAt: string;
}

export interface PresignResponse {
  uploadUrl: string;
  key: string;
  expiresInSeconds: number;
}
