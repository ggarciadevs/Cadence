"use client";

import { ArrowUpRight, CheckCircle2, CreditCard, Landmark, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/context/AuthContext";
import { ApiError, apiFetch } from "@/lib/api";
import type { LicenseTierType } from "@/types/beat";

interface ConnectStatus {
  connected: boolean;
  onboarded: boolean;
  detailsSubmitted: boolean;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
}

interface ProducerSale {
  id: string;
  createdAt: string;
  amountPaidCents: number;
  platformFeeCents: number;
  netPayoutCents: number;
  beat: {
    id: string;
    title: string;
  };
  buyer: {
    id: string;
    displayName: string;
  };
  licenseTier: {
    id: string;
    tierType: LicenseTierType;
  };
}

interface SalesResponse {
  summary: {
    salesCount: number;
    totalGrossCents: number;
    totalPlatformFeeCents: number;
    totalNetPayoutCents: number;
  };
  sales: ProducerSale[];
}

const TIER_LABELS: Record<LicenseTierType, string> = {
  MP3_LEASE: "MP3 Lease",
  WAV_LEASE: "WAV Lease",
  STEMS_LEASE: "Stems Lease",
  EXCLUSIVE: "Exclusive Rights",
};

function formatDollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function ProducerPayoutsCard() {
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState<ConnectStatus | null>(null);
  const [salesData, setSalesData] = useState<SalesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<ConnectStatus>("/api/connect/status"),
      apiFetch<SalesResponse>("/api/orders/sales"),
    ])
      .then(([connectRes, salesRes]) => {
        if (!active) return;
        setStatus(connectRes);
        setSalesData(salesRes);
        if (connectRes.onboarded) {
          void refreshUser();
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : "Could not load Stripe Connect telemetry.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshUser]);

  async function handleOnboard() {
    setError(null);
    setActionLoading(true);
    try {
      const res = await apiFetch<{ url: string }>("/api/connect/onboard", {
        method: "POST",
      });
      window.location.assign(res.url);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to start Stripe Express payout setup.",
      );
      setActionLoading(false);
    }
  }

  async function handleOpenDashboard() {
    setError(null);
    setActionLoading(true);
    try {
      const res = await apiFetch<{ url: string }>("/api/connect/dashboard", {
        method: "POST",
      });
      window.open(res.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to open Stripe Express Dashboard.",
      );
    } finally {
      setActionLoading(false);
    }
  }

  const summary = salesData?.summary ?? {
    salesCount: 0,
    totalGrossCents: 0,
    totalPlatformFeeCents: 0,
    totalNetPayoutCents: 0,
  };

  return (
    <Card className="space-y-6 p-6 sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#1A1A1A]/10 pb-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={status?.onboarded ? "success" : "signal"}>
              {loading
                ? "Checking Connect…"
                : status?.onboarded
                  ? "Stripe Express · Active"
                  : status?.connected
                    ? "Stripe Express · Action Needed"
                    : "Stripe Express · Not Connected"}
            </Badge>
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#1A1A1A]/50">
              90% Producer Split · 10% Platform Fee
            </span>
          </div>
          <h2 className="mt-2.5 text-xl font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            Payouts &amp;{" "}
            <span className="font-serif italic font-medium text-[#2E4036]">
              Split Ledger
            </span>
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] text-[#1A1A1A]/65">
            {status?.onboarded
              ? "Verified Express payouts are active. Every completed license order automatically transfers 90% directly to your connected Stripe account."
              : "Connect your Stripe Express payout account so artists can check out your beats and receive 90% net proceeds automatically."}
          </p>
        </div>

        <div className="shrink-0">
          {!loading &&
            (status?.onboarded ? (
              <Button
                variant="secondary"
                size="md"
                isLoading={actionLoading}
                onClick={() => void handleOpenDashboard()}
              >
                <Landmark className="h-4 w-4" /> Stripe Dashboard
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                variant="clay"
                size="md"
                isLoading={actionLoading}
                onClick={() => void handleOnboard()}
              >
                <CreditCard className="h-4 w-4" />
                {status?.connected ? "Continue Stripe Setup" : "Connect Stripe Payouts"}
              </Button>
            ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-2xl border border-[#CC5833]/35 bg-[#CC5833]/10 px-4 py-3 text-[13px] text-[#CC5833]"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && status && !status.onboarded && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#CC5833]/25 bg-[#CC5833]/8 px-4 py-3 text-[12px] text-[#1A1A1A]/80">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#CC5833]" />
          <div>
            <p className="font-semibold text-[#1A1A1A]">
              Checkout is paused until payout onboarding finishes
            </p>
            <p className="mt-0.5 text-[#1A1A1A]/65">
              Stripe requires verified payout details before Cadence can attach destination
              transfers to buyer Checkout sessions.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#1A1A1A]/10 bg-[#F2F0E9]/65 p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#1A1A1A]/55">
            Net Earnings (90%)
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-[#2E4036]">
            {formatDollars(summary.totalNetPayoutCents)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#1A1A1A]/10 bg-[#F2F0E9]/65 p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#1A1A1A]/55">
            Gross Sales
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            {formatDollars(summary.totalGrossCents)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#1A1A1A]/10 bg-[#F2F0E9]/65 p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#1A1A1A]/55">
            Platform Fee (10%)
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-[#1A1A1A]/75">
            {formatDollars(summary.totalPlatformFeeCents)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#1A1A1A]/10 bg-[#F2F0E9]/65 p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#1A1A1A]/55">
            Completed Orders
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            {summary.salesCount}
          </p>
        </div>
      </div>

      {salesData && salesData.sales.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#2E4036]">
            Recent Completed Sales
          </h3>
          <div className="divide-y divide-[#1A1A1A]/10 overflow-hidden rounded-2xl border border-[#1A1A1A]/10 bg-white">
            {salesData.sales.slice(0, 8).map((sale) => (
              <div
                key={sale.id}
                className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E4036]" />
                  <div>
                    <p className="text-[13px] font-semibold text-[#1A1A1A]">
                      {sale.beat.title}
                    </p>
                    <p className="font-mono text-[11px] text-[#1A1A1A]/55">
                      {TIER_LABELS[sale.licenseTier.tierType]} · Licensed to{" "}
                      {sale.buyer.displayName}
                    </p>
                  </div>
                </div>
                <div className="text-left font-mono text-[12px] sm:text-right">
                  <p className="font-semibold text-[#2E4036]">
                    +{formatDollars(sale.netPayoutCents)} net
                  </p>
                  <p className="text-[10px] text-[#1A1A1A]/50">
                    {formatDollars(sale.amountPaidCents)} gross ·{" "}
                    {formatDollars(sale.platformFeeCents)} fee
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        !loading && (
          <p className="font-mono text-[12px] text-[#1A1A1A]/55">
            No completed license sales yet. Completed Express split transfers will appear here.
          </p>
        )
      )}
    </Card>
  );
}
