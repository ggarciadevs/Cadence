import { CatalogBrowser } from "@/components/catalog/CatalogBrowser";
import { Badge } from "@/components/ui/Badge";

export default function CatalogPage() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 pb-32 pt-28 sm:px-6">
      <div className="border-b border-[#1A1A1A]/10 pb-6">
        <Badge tone="accent">Live Beat Catalog</Badge>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#1A1A1A] sm:text-4xl">
          Audition studio-ready{" "}
          <span className="font-serif italic font-medium text-[#2E4036]">
            instrumentals
          </span>
          .
        </h1>
        <p className="mt-2 max-w-2xl text-[14px] text-[#1A1A1A]/65">
          Filter by tempo, musical key, and genre. Stream tagged previews straight from private S3
          and inspect available MP3, WAV, Stems, and Exclusive rights.
        </p>
      </div>

      <CatalogBrowser />
    </div>
  );
}
