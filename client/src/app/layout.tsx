import type { Metadata } from "next";
import {
  Cormorant_Garamond,
  JetBrains_Mono,
  Outfit,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { Navbar } from "@/components/layout/Navbar";
import { GlobalAudioPlayer } from "@/components/player/GlobalAudioPlayer";
import { AudioPlayerProvider } from "@/context/AudioPlayerContext";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Cadence — Studio-Grade Beat Licensing Instrument",
  description:
    "Direct-to-S3 master delivery, dynamic license tiers, and automated PDF rights contracts for independent producers and artists.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${outfit.variable} ${cormorant.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F2F0E9] text-[#1A1A1A]">
        <div className="noise-overlay" aria-hidden="true" />
        <AuthProvider>
          <AudioPlayerProvider>
            <Navbar />
            <main className="flex flex-1 flex-col">{children}</main>
            <GlobalAudioPlayer />
          </AudioPlayerProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
