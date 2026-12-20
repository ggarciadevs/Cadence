"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/context/AuthContext";

function LibraryContent() {
  const { user } = useAuth();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e5ea] pb-6">
        <div>
          <Badge tone="neutral">Artist Library</Badge>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[#1d1d1f]">
            Welcome, {user?.displayName}
          </h1>
          <p className="mt-1 text-[14px] text-[#6e6e73]">
            Contracting legal name: <span className="text-[#1d1d1f]">{user?.legalName}</span>
          </p>
        </div>
      </div>

      <Card className="mt-8">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1d1d1f]">
          Licensed Beats &amp; PDF Contracts (Weeks 2–3)
        </h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[#6e6e73]">
          Your artist account is active. Beats you license via Stripe Checkout and their
          signed PDF agreements will appear here for instant download.
        </p>
      </Card>
    </div>
  );
}

export default function LibraryPage() {
  return (
    <RequireAuth allowedRole="ARTIST">
      <LibraryContent />
    </RequireAuth>
  );
}
