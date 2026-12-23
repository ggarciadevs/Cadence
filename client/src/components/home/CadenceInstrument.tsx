"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  Check,
  Disc3,
  FileCheck2,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=2000&q=80";
const MANIFESTO_IMAGE =
  "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=2000&q=80";

interface ShufflerCard {
  id: string;
  label: string;
  price: string;
  meta: string;
  status: string;
}

const INITIAL_SHUFFLER_CARDS: ShufflerCard[] = [
  {
    id: "mp3",
    label: "MP3 Lease",
    price: "$29.99",
    meta: "50,000 Streams · 2 Yr Term",
    status: "Untagged MP3 Ready",
  },
  {
    id: "wav",
    label: "WAV Lease",
    price: "$49.99",
    meta: "250,000 Streams · 5 Yr Term",
    status: "Lossless 24-bit WAV",
  },
  {
    id: "stems",
    label: "Stems Lease",
    price: "$99.99",
    meta: "500,000 Streams · 10 Yr Term",
    status: "Trackout ZIP Unlocked",
  },
];

const TELEMETRY_MESSAGES = [
  "Presigning 120s S3 PutObject URL (us-east-2)...",
  "Validating audio/wav · 142 BPM · F# Minor...",
  "Unlocking WAV_LEASE & EXCLUSIVE license tiers...",
  "Enforcing stripe_session_id @unique idempotency...",
  "Generating 1:1 PDF contract · Prior-lease check OK...",
];

const DAYS = ["S", "M", "T", "W", "T", "F", "S"];

const STEM_CELLS = [
  { code: "CVR", label: "Cover Art", active: true },
  { code: "PRV", label: "Tagged MP3", active: true },
  { code: "MP3", label: "Untagged MP3", active: true },
  { code: "WAV", label: "Lossless WAV", active: true },
  { code: "STM", label: "Stems ZIP", active: true },
  { code: "EXC", label: "Exclusive", active: false },
];

export function CadenceInstrument() {
  const rootRef = useRef<HTMLDivElement>(null);

  // Artifact 1: Diagnostic Shuffler using unshift(pop()) every 3s
  const [shufflerCards, setShufflerCards] = useState<ShufflerCard[]>(
    INITIAL_SHUFFLER_CARDS,
  );

  // Artifact 2: Telemetry Typewriter
  const [msgIndex, setMsgIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);

  // Artifact 3: Mock Cursor Protocol Scheduler
  const [activeDay, setActiveDay] = useState<number>(3);
  const [cursorStep, setCursorStep] = useState<
    "enter" | "day" | "clickDay" | "save" | "clickSave" | "fade"
  >("enter");
  const [savedFlag, setSavedFlag] = useState(false);

  // Card 1 cycle (unshift(pop()))
  useEffect(() => {
    const id = window.setInterval(() => {
      setShufflerCards((prev) => {
        const next = [...prev];
        const popped = next.pop();
        if (popped) next.unshift(popped);
        return next;
      });
    }, 3000);
    return () => window.clearInterval(id);
  }, []);

  // Card 2 typewriter cycle
  useEffect(() => {
    const current = TELEMETRY_MESSAGES[msgIndex];
    if (charIndex < current.length) {
      const t = window.setTimeout(() => setCharIndex((c) => c + 1), 36);
      return () => window.clearTimeout(t);
    }
    const pause = window.setTimeout(() => {
      setCharIndex(0);
      setMsgIndex((m) => (m + 1) % TELEMETRY_MESSAGES.length);
    }, 1700);
    return () => window.clearTimeout(pause);
  }, [charIndex, msgIndex]);

  // Card 3 automated SVG cursor sequence
  useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

    async function runLoop() {
      const targetDays = [3, 5, 1];
      let ptr = 0;
      while (!cancelled) {
        setSavedFlag(false);
        setCursorStep("enter");
        await wait(550);
        if (cancelled) break;

        setCursorStep("day");
        await wait(650);
        if (cancelled) break;

        setCursorStep("clickDay");
        setActiveDay(targetDays[ptr % targetDays.length]);
        ptr += 1;
        await wait(450);
        if (cancelled) break;

        setCursorStep("save");
        await wait(650);
        if (cancelled) break;

        setCursorStep("clickSave");
        setSavedFlag(true);
        await wait(500);
        if (cancelled) break;

        setCursorStep("fade");
        await wait(1100);
      }
    }

    void runLoop();
    return () => {
      cancelled = true;
    };
  }, []);

  // GSAP 3 + ScrollTrigger choreography wrapped cleanly in gsap.context()
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      // Hero staggered entrance
      gsap.from("[data-hero-stagger]", {
        y: 36,
        opacity: 0,
        duration: 0.95,
        stagger: 0.12,
        ease: "power3.out",
        clearProps: "transform",
      });

      // Manifesto parallax texture
      gsap.to("[data-manifesto-bg]", {
        yPercent: 18,
        ease: "none",
        scrollTrigger: {
          trigger: "[data-manifesto-section]",
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      });

      // Manifesto text comparison reveal
      gsap.from("[data-manifesto-line]", {
        y: 42,
        opacity: 0,
        duration: 0.9,
        stagger: 0.18,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-manifesto-section]",
          start: "top 68%",
          once: true,
        },
      });

      // Sticky Stacking Archive: scale 0.9, blur 20px, opacity 0.5 as next card covers it
      const stackCards = gsap.utils.toArray<HTMLElement>("[data-stack-card]");
      stackCards.forEach((card, index) => {
        const nextCard = stackCards[index + 1];
        if (!nextCard) return;

        gsap.to(card, {
          scale: 0.9,
          opacity: 0.5,
          filter: "blur(20px)",
          ease: "none",
          scrollTrigger: {
            trigger: nextCard,
            start: "top 85%",
            end: "top 20%",
            scrub: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const cursorTransform =
    cursorStep === "enter"
      ? "translate(16px, 8px) scale(1)"
      : cursorStep === "day"
        ? "translate(124px, 46px) scale(1)"
        : cursorStep === "clickDay"
          ? "translate(124px, 46px) scale(0.84)"
          : cursorStep === "save"
            ? "translate(216px, 114px) scale(1)"
            : cursorStep === "clickSave"
              ? "translate(216px, 114px) scale(0.84)"
              : "translate(240px, 126px) scale(0.9)";

  return (
    <div ref={rootRef} className="w-full overflow-x-clip">
      {/* A/B. HERO SECTION (100dvh, moody studio bg + Moss-to-Charcoal overlay, bottom-left third) */}
      <section className="relative flex min-h-[100dvh] items-end overflow-hidden bg-[#1A1A1A] px-6 pb-16 pt-32 sm:px-12 sm:pb-24">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${HERO_IMAGE})` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#1A1A1A] via-[#2E4036]/80 to-[#1A1A1A]/75"
        />

        <div className="relative z-10 mx-auto w-full max-w-6xl">
          <div className="max-w-2xl">
            <p
              data-hero-stagger
              className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#F2F0E9]/75"
            >
              Cadence · Audio Rights Infrastructure
            </p>
            <h1 data-hero-stagger className="mt-4 text-[#F2F0E9]">
              <span className="block font-sans text-4xl font-semibold tracking-[-0.04em] sm:text-6xl leading-[1.02]">
                Sound is the
              </span>
              <span className="mt-1 block font-serif text-6xl italic font-medium tracking-[-0.02em] text-[#F2F0E9] sm:text-8xl leading-[0.92]">
                Instrument.
              </span>
            </h1>

            <p
              data-hero-stagger
              className="mt-6 max-w-lg text-[15px] leading-relaxed text-[#F2F0E9]/80 sm:text-[16px]"
            >
              Direct-to-S3 audio masters, file-gated license tiers, and automated PDF
              agreements built for independent producers and recording artists.
            </p>

            <div data-hero-stagger className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/catalog">
                <Button variant="clay" size="lg">
                  Explore Catalog <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/studio">
                <Button
                  variant="secondary"
                  size="lg"
                  className="!border-white/25 !bg-white/10 !text-[#F2F0E9] hover:!text-[#F2F0E9]"
                >
                  Open Producer Studio
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* C. FEATURES — THE PRECISION MICRO-UI DASHBOARD */}
      <section className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
        <div className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#CC5833]">
              01 · Precision Audio Architecture
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#1A1A1A] sm:text-5xl">
              Engineered like a{" "}
              <span className="font-serif italic font-medium text-[#2E4036]">
                mastering console
              </span>
              .
            </h2>
          </div>
          <p className="max-w-sm text-[14px] leading-relaxed text-[#1A1A1A]/70">
            Every beat upload runs through strict S3 validation, deterministic tier
            unlocking, and transactional rights enforcement.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Card 1: Diagnostic Shuffler (unshift(pop()) every 3s with spring bounce) */}
          <div className="flex flex-col justify-between rounded-[2rem] border border-[#1A1A1A]/10 bg-white/80 p-7 shadow-[0_14px_40px_rgba(26,26,26,0.04)]">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#2E4036]">
                  Tier Intelligence
                </span>
                <Disc3 className="h-4 w-4 text-[#CC5833]" />
              </div>
              <h3 className="mt-2 text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
                Dynamic License Shuffler
              </h3>
              <p className="mt-1.5 text-[13px] text-[#1A1A1A]/65">
                Attached deliverables automatically unlock matching lease tiers.
              </p>
            </div>

            <div className="relative mt-8 h-48">
              {shufflerCards.map((card, idx) => {
                const offsetY = idx * 18;
                const scale = 1 - idx * 0.05;
                const zIndex = 30 - idx * 10;
                const opacity = 1 - idx * 0.18;
                return (
                  <div
                    key={card.id}
                    style={{
                      transform: `translateY(${offsetY}px) scale(${scale})`,
                      zIndex,
                      opacity,
                      transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)",
                    }}
                    className="absolute inset-x-0 top-0 rounded-[1.5rem] border border-[#1A1A1A]/10 bg-[#F2F0E9] p-4 shadow-[0_8px_24px_rgba(26,26,26,0.06)] transition-all duration-700"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[14px] text-[#1A1A1A]">
                        {card.label}
                      </span>
                      <span className="font-mono text-[13px] font-semibold text-[#CC5833]">
                        {card.price}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#1A1A1A]/65">
                      {card.meta}
                    </p>
                    <div className="mt-3 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#2E4036]">
                      <Check className="h-3 w-3" />
                      <span>{card.status}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card 2: Telemetry Typewriter */}
          <div className="flex flex-col justify-between rounded-[2rem] border border-[#1A1A1A]/10 bg-white/80 p-7 shadow-[0_14px_40px_rgba(26,26,26,0.04)]">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#2E4036]">
                  Ingestion Stream
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#CC5833]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#CC5833]" />
                  Live Feed
                </span>
              </div>
              <h3 className="mt-2 text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
                Pipeline Telemetry
              </h3>
              <p className="mt-1.5 text-[13px] text-[#1A1A1A]/65">
                Zero audio buffers pass through Express; presigned keys verify live.
              </p>
            </div>

            <div className="mt-8 rounded-[1.5rem] border border-[#1A1A1A]/10 bg-[#1A1A1A] p-5 text-[#F2F0E9]">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5 font-mono text-[10px] text-[#F2F0E9]/55">
                <span>cadence-api · us-east-2</span>
                <Radio className="h-3.5 w-3.5 text-[#CC5833]" />
              </div>
              <div className="mt-4 min-h-[72px] font-mono text-[12px] leading-relaxed text-[#F2F0E9]">
                <span className="text-[#CC5833]">$ </span>
                <span>{TELEMETRY_MESSAGES[msgIndex].slice(0, charIndex)}</span>
                <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CC5833] align-middle" />
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-2.5 font-mono text-[10px] text-[#F2F0E9]/50">
                <span>Postgres 17 · Prisma</span>
                <span className="text-emerald-400">200 OK</span>
              </div>
            </div>
          </div>

          {/* Card 3: Mock Cursor Protocol Scheduler */}
          <div className="flex flex-col justify-between rounded-[2rem] border border-[#1A1A1A]/10 bg-white/80 p-7 shadow-[0_14px_40px_rgba(26,26,26,0.04)]">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#2E4036]">
                  Release Cadence
                </span>
                <Sparkles className="h-4 w-4 text-[#2E4036]" />
              </div>
              <h3 className="mt-2 text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
                Drop &amp; Rights Scheduler
              </h3>
              <p className="mt-1.5 text-[13px] text-[#1A1A1A]/65">
                Stage beats in Draft and publish weekly drops on your exact schedule.
              </p>
            </div>

            <div className="relative mt-8 overflow-hidden rounded-[1.5rem] border border-[#1A1A1A]/10 bg-[#F2F0E9] p-5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#1A1A1A]/55">
                <span>Weekly Release Grid</span>
                <span>{savedFlag ? "Published" : "Drafting"}</span>
              </div>

              <div className="mt-3 grid grid-cols-7 gap-1.5">
                {DAYS.map((day, idx) => {
                  const active = idx === activeDay;
                  return (
                    <div
                      key={`${day}-${idx}`}
                      className={`flex h-9 items-center justify-center rounded-xl font-mono text-[11px] font-semibold transition-all duration-300 ${
                        active
                          ? "bg-[#2E4036] text-[#F2F0E9] scale-95 shadow-sm"
                          : "bg-white/80 text-[#1A1A1A]/60 border border-[#1A1A1A]/10"
                      }`}
                    >
                      {day}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#1A1A1A]/60">
                  Auto-sync tiers
                </span>
                <span
                  className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] font-medium transition-all duration-200 ${
                    savedFlag
                      ? "bg-[#CC5833] text-[#F2F0E9] scale-95"
                      : "bg-[#1A1A1A] text-[#F2F0E9]"
                  }`}
                >
                  {savedFlag ? "Saved ✓" : "Publish"}
                </span>
              </div>

              {/* Automated SVG Cursor */}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                style={{
                  transform: cursorTransform,
                  opacity: cursorStep === "fade" ? 0 : 1,
                }}
                className="pointer-events-none absolute left-0 top-0 h-5 w-5 text-[#CC5833] drop-shadow transition-all duration-500 ease-out"
              >
                <path
                  fill="currentColor"
                  stroke="#F2F0E9"
                  strokeWidth="1.4"
                  d="M4 3l14 7.5-6.2 1.8L9.6 18.5 4 3z"
                />
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* D. PHILOSOPHY — THE MANIFESTO (Charcoal with parallax organic studio texture) */}
      <section
        data-manifesto-section
        className="relative overflow-hidden bg-[#1A1A1A] py-28 text-[#F2F0E9] sm:py-40"
      >
        <div
          data-manifesto-bg
          aria-hidden="true"
          className="absolute -inset-y-20 inset-x-0 bg-cover bg-center opacity-20"
          style={{ backgroundImage: `url(${MANIFESTO_IMAGE})` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#1A1A1A] via-[#1A1A1A]/70 to-[#1A1A1A]"
        />

        <div className="relative z-10 mx-auto max-w-5xl px-6 sm:px-10">
          <p
            data-manifesto-line
            className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#CC5833]"
          >
            02 · The Licensing Manifesto
          </p>

          <p
            data-manifesto-line
            className="mt-8 text-3xl font-semibold tracking-[-0.03em] text-[#F2F0E9]/45 sm:text-5xl leading-[1.15]"
          >
            Legacy beat stores ask:
            <br />
            How fast can you wire a PayPal?
          </p>

          <h2
            data-manifesto-line
            className="mt-10 text-4xl font-semibold tracking-[-0.03em] text-[#F2F0E9] sm:text-6xl leading-[1.1]"
          >
            We ask:{" "}
            <span className="font-serif italic font-medium text-[#CC5833]">
              Are your rights bulletproof?
            </span>
          </h2>
        </div>
      </section>

      {/* E. PROTOCOL — STICKY STACKING ARCHIVE (3 cards, ScrollTrigger scale 0.9 + blur 20px + opacity 0.5) */}
      <section className="mx-auto w-full max-w-5xl px-4 py-24 sm:px-6 sm:py-32">
        <div className="mb-14">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#CC5833]">
            03 · Fulfillment Protocol
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#1A1A1A] sm:text-5xl">
            Three layers from upload to{" "}
            <span className="font-serif italic font-medium text-[#2E4036]">
              cleared master
            </span>
            .
          </h2>
        </div>

        <div className="space-y-10">
          {/* Card 01: Rotating concentric gear/vinyl rings */}
          <div
            data-stack-card
            className="sticky top-24 flex min-h-[72vh] flex-col justify-between rounded-[2.5rem] border border-[#1A1A1A]/10 bg-white p-8 shadow-[0_24px_60px_rgba(26,26,26,0.08)] sm:p-12"
          >
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#2E4036]">
              <span>Protocol 01 · Private S3 Ingestion</span>
              <span>Block Public Access: ON</span>
            </div>

            <div className="my-8 grid items-center gap-10 md:grid-cols-12">
              <div className="md:col-span-7">
                <h3 className="text-3xl font-semibold tracking-[-0.03em] text-[#1A1A1A] sm:text-4xl">
                  Direct browser-to-S3{" "}
                  <span className="font-serif italic font-medium text-[#CC5833]">
                    vault transfer
                  </span>
                  .
                </h3>
                <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#1A1A1A]/70">
                  Lossless WAV masters and 500 MB stem archives never bottleneck Express.
                  Presigned PUT links expire in 120 seconds and bind keys to the producer ID.
                </p>
              </div>

              <div className="flex items-center justify-center md:col-span-5">
                <div className="relative flex h-48 w-48 items-center justify-center rounded-full border border-[#2E4036]/15 bg-[#F2F0E9]">
                  <svg
                    viewBox="0 0 120 120"
                    className="h-36 w-36 animate-[spin_18s_linear_infinite] text-[#2E4036]"
                  >
                    <circle
                      cx="60"
                      cy="60"
                      r="52"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeDasharray="6 6"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="36"
                      fill="none"
                      stroke="#CC5833"
                      strokeWidth="2"
                      strokeDasharray="14 8"
                    />
                    <circle cx="60" cy="60" r="10" fill="currentColor" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#1A1A1A]/10 pt-4 font-mono text-[11px] text-[#1A1A1A]/60">
              <span>POST /api/uploads/presign</span>
              <span>us-east-2 · IAM Least Privilege</span>
            </div>
          </div>

          {/* Card 02: Scanning laser-grid over deliverable cells */}
          <div
            data-stack-card
            className="sticky top-24 flex min-h-[72vh] flex-col justify-between rounded-[2.5rem] border border-white/10 bg-[#2E4036] p-8 text-[#F2F0E9] shadow-[0_24px_60px_rgba(26,26,26,0.16)] sm:p-12"
          >
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#F2F0E9]/70">
              <span>Protocol 02 · File-Gated Tier Matrix</span>
              <span>Prisma $transaction</span>
            </div>

            <div className="my-8 grid items-center gap-10 md:grid-cols-12">
              <div className="md:col-span-7">
                <h3 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                  Every license tier{" "}
                  <span className="font-serif italic font-medium text-[#CC5833]">
                    earned by asset
                  </span>
                  .
                </h3>
                <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#F2F0E9]/75">
                  No stems ZIP means no Stems tier—verified on both the Studio UI and
                  backend before PostgreSQL commits the beat and tier records atomically.
                </p>
              </div>

              <div className="relative overflow-hidden rounded-[1.5rem] border border-white/15 bg-[#1A1A1A]/60 p-4 md:col-span-5">
                <div className="grid grid-cols-3 gap-2">
                  {STEM_CELLS.map((cell) => (
                    <div
                      key={cell.code}
                      className={`rounded-xl border p-3 font-mono ${
                        cell.active
                          ? "border-white/15 bg-white/5 text-[#F2F0E9]"
                          : "border-[#CC5833]/35 bg-[#CC5833]/10 text-[#CC5833]"
                      }`}
                    >
                      <div className="text-[11px] font-bold">{cell.code}</div>
                      <div className="mt-1 text-[9px] opacity-70">{cell.label}</div>
                    </div>
                  ))}
                </div>
                {/* Scanning laser beam */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 animate-pulse bg-gradient-to-r from-transparent via-[#CC5833] to-transparent shadow-[0_0_12px_#CC5833]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/15 pt-4 font-mono text-[11px] text-[#F2F0E9]/65">
              <span>POST /api/beats</span>
              <span>Atomic Postgres Commit</span>
            </div>
          </div>

          {/* Card 03: Pulsing EKG / Audio waveform path */}
          <div
            data-stack-card
            className="sticky top-24 flex min-h-[72vh] flex-col justify-between rounded-[2.5rem] border border-white/10 bg-[#1A1A1A] p-8 text-[#F2F0E9] shadow-[0_24px_60px_rgba(26,26,26,0.22)] sm:p-12"
          >
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#F2F0E9]/70">
              <span>Protocol 03 · Contracts &amp; Exclusivity</span>
              <span>1:1 Order → PDF</span>
            </div>

            <div className="my-8 grid items-center gap-10 md:grid-cols-12">
              <div className="md:col-span-7">
                <h3 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                  Automated PDF{" "}
                  <span className="font-serif italic font-medium text-[#CC5833]">
                    legal synthesis
                  </span>
                  .
                </h3>
                <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#F2F0E9]/75">
                  Verified Stripe webhooks generate signed PDF contracts in S3—injecting
                  prior non-exclusive lease disclosures automatically when exclusive rights sell.
                </p>
              </div>

              <div className="rounded-[1.5rem] border border-white/10 bg-[#2E4036]/30 p-6 md:col-span-5">
                <svg viewBox="0 0 260 80" className="h-24 w-full">
                  <path
                    d="M0 40 L45 40 L58 18 L70 64 L84 10 L98 68 L112 40 L155 40 L168 24 L180 56 L192 40 L260 40"
                    fill="none"
                    stroke="#CC5833"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-ekg"
                  />
                </svg>
                <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-[#F2F0E9]/70">
                  <span className="inline-flex items-center gap-1.5">
                    <FileCheck2 className="h-3.5 w-3.5 text-[#CC5833]" />
                    Prior-lease check
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-4 font-mono text-[11px] text-[#F2F0E9]/60">
              <span>contracts.order_id @unique</span>
              <span>SOLD_EXCLUSIVE Showcase</span>
            </div>
          </div>
        </div>
      </section>

      {/* F. MEMBERSHIP & FOOTER */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-28 pt-12 sm:px-6">
        <div className="mb-14 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#CC5833]">
            04 · Access &amp; Tiers
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#1A1A1A] sm:text-5xl">
            Built for{" "}
            <span className="font-serif italic font-medium text-[#2E4036]">
              independent catalogs
            </span>
            .
          </h2>
        </div>

        <div className="grid items-stretch gap-6 lg:grid-cols-3">
          {/* Tier 1 */}
          <div className="flex flex-col justify-between rounded-[2rem] border border-[#1A1A1A]/10 bg-white p-8">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#1A1A1A]/60">
                Artist Pass
              </p>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-semibold tracking-[-0.03em]">$0</span>
                <span className="text-[13px] text-[#1A1A1A]/55">/ forever</span>
              </div>
              <p className="mt-3 text-[13px] text-[#1A1A1A]/70">
                Browse tagged previews, filter by BPM &amp; key, and store every PDF contract.
              </p>
              <ul className="mt-6 space-y-2.5 text-[13px] text-[#1A1A1A]/80">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#2E4036]" /> Instant Stripe Checkout
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#2E4036]" /> Private S3 master downloads
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#2E4036]" /> Legal-name PDF agreements
                </li>
              </ul>
            </div>
            <Link href="/register" className="mt-8 block">
              <Button variant="secondary" size="lg" className="w-full">
                Create Artist account
              </Button>
            </Link>
          </div>

          {/* Tier 2 — "Performance" style pop with Moss #2E4036 bg & Clay #CC5833 CTA */}
          <div className="flex flex-col justify-between rounded-[2rem] border border-[#2E4036] bg-[#2E4036] p-8 text-[#F2F0E9] shadow-[0_24px_60px_rgba(46,64,54,0.22)]">
            <div>
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#F2F0E9]/75">
                  Producer Studio
                </p>
                <span className="rounded-full bg-[#CC5833] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#F2F0E9]">
                  Most Popular
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-semibold tracking-[-0.03em]">$0</span>
                <span className="text-[13px] text-[#F2F0E9]/70">/ beta access</span>
              </div>
              <p className="mt-3 text-[13px] text-[#F2F0E9]/80">
                Upload untagged MP3/WAV masters and trackout stems straight to S3 with
                automatic tier unlocking.
              </p>
              <ul className="mt-6 space-y-2.5 text-[13px] text-[#F2F0E9]/90">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#CC5833]" /> Direct-to-S3 presigned uploads
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#CC5833]" /> Custom MP3 / WAV / Stems / Exclusive
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#CC5833]" /> Exclusive-sale protection
                </li>
              </ul>
            </div>
            <Link href="/register" className="mt-8 block">
              <Button variant="clay" size="lg" className="w-full">
                Launch Producer Studio <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          {/* Tier 3 */}
          <div className="flex flex-col justify-between rounded-[2rem] border border-[#1A1A1A]/10 bg-white p-8">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#1A1A1A]/60">
                Exclusive Rights
              </p>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-semibold tracking-[-0.03em]">1:1</span>
                <span className="text-[13px] text-[#1A1A1A]/55">ownership lock</span>
              </div>
              <p className="mt-3 text-[13px] text-[#1A1A1A]/70">
                Full exclusive buyouts flip beat status to showcase and inject prior-lease
                disclosures automatically.
              </p>
              <ul className="mt-6 space-y-2.5 text-[13px] text-[#1A1A1A]/80">
                <li className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[#2E4036]" /> Race-condition safe locks
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#2E4036]" /> Prior active lease clause check
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#2E4036]" /> Existing leaseholders keep access
                </li>
              </ul>
            </div>
            <Link href="/login" className="mt-8 block">
              <Button variant="secondary" size="lg" className="w-full">
                Sign in to manage
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Deep Charcoal Footer with rounded-t-[4rem] & System Operational indicator */}
      <footer className="rounded-t-[4rem] bg-[#1A1A1A] px-6 py-16 text-[#F2F0E9] sm:px-12">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-10 border-b border-white/10 pb-12 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#CC5833]">
              Cadence Audio Atelier
            </p>
            <h2 className="mt-3 font-serif text-3xl italic text-[#F2F0E9] sm:text-4xl">
              Precision rights for independent sound.
            </h2>
          </div>

          <div className="flex flex-wrap gap-6 text-[13px] text-[#F2F0E9]/75">
            <Link href="/catalog" className="hover:text-[#F2F0E9]">
              Catalog
            </Link>
            <Link href="/studio" className="hover:text-[#F2F0E9]">
              Producer Studio
            </Link>
            <Link href="/library" className="hover:text-[#F2F0E9]">
              Artist Library
            </Link>
            <Link href="/login" className="hover:text-[#F2F0E9]">
              Sign in
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-8 flex max-w-6xl flex-wrap items-center justify-between gap-4 font-mono text-[11px] text-[#F2F0E9]/55">
          <span>© 2026 Cadence Marketplace</span>
          <span className="inline-flex items-center gap-2 text-[#F2F0E9]/85">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            System Operational · S3 + Postgres 17
          </span>
        </div>
      </footer>
    </div>
  );
}
