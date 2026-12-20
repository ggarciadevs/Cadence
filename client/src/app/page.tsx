import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const PREVIEW_STEPS = [
  {
    label: "Direct-to-S3 Audio",
    title: "Stems unlock tiers automatically",
    description:
      "Producers upload tagged previews, untagged MP3/WAV masters, and stems directly to S3—dynamically unlocking each license tier.",
  },
  {
    label: "Clear Licensing",
    title: "MP3, WAV, Stems & Exclusive",
    description:
      "Every beat carries transparent stream caps, contract terms, and exclusive-sale protection with prior-lease clauses.",
  },
  {
    label: "Instant Fulfillment",
    title: "Verified Checkout & PDF Contracts",
    description:
      "Stripe Checkout and automated PDF contract generation deliver signed agreements and masters the moment payment clears.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <section className="mx-auto max-w-3xl text-center">
        <Badge tone="neutral">Beat Licensing, Refined</Badge>
        <h1 className="mt-5 text-4xl font-semibold tracking-[-0.035em] text-[#1d1d1f] sm:text-6xl leading-[1.08]">
          Studio-grade beats.
          <br />
          Clear rights from day one.
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-[#6e6e73]">
          Cadence connects independent producers and recording artists with transparent
          licensing tiers, lossless stems, and instant PDF contracts.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link href="/register">
            <Button variant="primary" size="lg">
              Create an account
            </Button>
          </Link>
          <Link href="/login">
            <Button variant="secondary" size="lg">
              Sign in
            </Button>
          </Link>
        </div>
      </section>

      <section className="mt-20 grid gap-5 sm:grid-cols-3">
        {PREVIEW_STEPS.map((item) => (
          <Card key={item.title} className="flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0071e3]">
                {item.label}
              </p>
              <h2 className="mt-2 text-[18px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                {item.title}
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[#6e6e73]">
                {item.description}
              </p>
            </div>
          </Card>
        ))}
      </section>
    </div>
  );
}
