"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/context/AuthContext";

function StudioContent() {
  const { user } = useAuth();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e5ea] pb-6">
        <div>
          <Badge tone="accent">Producer Studio</Badge>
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
          Direct-to-S3 Upload Pipeline (Week 2)
        </h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[#6e6e73]">
          Your producer workspace is authenticated via HTTP-only cookies and ready for
          presigned S3 beat uploads, dynamic license tier unlocking, and catalog publishing.
        </p>
      </Card>
    </div>
  );
}

export default function StudioPage() {
  return (
    <RequireAuth allowedRole="PRODUCER">
      <StudioContent />
    </RequireAuth>
  );
}
