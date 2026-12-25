"use client";

import { CheckCircle2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function BannerInner({ expected }: { expected: "success" | "canceled" }) {
  const searchParams = useSearchParams();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || searchParams.get("checkout") !== expected) {
    return null;
  }

  if (expected === "success") {
    return (
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#2E4036]/25 bg-[#2E4036]/10 px-5 py-3.5 text-[13px] text-[#2E4036]">
        <span className="inline-flex items-center gap-2 font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Payment verified with Stripe. Your license and PDF contract will appear below as soon as webhook fulfillment finishes.
        </span>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="font-mono text-[11px] uppercase tracking-wider hover:underline cursor-pointer"
        >
          Dismiss
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#1A1A1A]/15 bg-white px-5 py-3 text-[13px] text-[#1A1A1A]">
      <span>Checkout was canceled. No charge was made.</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="font-mono text-[11px] uppercase tracking-wider text-[#2E4036] hover:underline cursor-pointer"
      >
        Dismiss
      </button>
    </div>
  );
}

export function CheckoutBanner({ expected }: { expected: "success" | "canceled" }) {
  return (
    <Suspense fallback={null}>
      <BannerInner expected={expected} />
    </Suspense>
  );
}
