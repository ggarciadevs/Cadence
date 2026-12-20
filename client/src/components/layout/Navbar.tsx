"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";

export function Navbar() {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
      router.push("/");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#e5e5ea] bg-[#fbfbfd]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="text-[17px] font-semibold tracking-[-0.025em] text-[#1d1d1f]"
          >
            Cadence
          </Link>
          <nav className="hidden sm:flex items-center gap-6 text-[14px] text-[#6e6e73]">
            <Link href="/" className="transition-colors hover:text-[#1d1d1f]">
              Explore
            </Link>
            {user?.role === "PRODUCER" && (
              <Link href="/studio" className="transition-colors hover:text-[#1d1d1f]">
                Studio
              </Link>
            )}
            {user?.role === "ARTIST" && (
              <Link href="/library" className="transition-colors hover:text-[#1d1d1f]">
                Library
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {isLoading ? (
            <div className="h-9 w-32 animate-pulse rounded-full bg-[#f5f5f7]" />
          ) : user ? (
            <>
              <Link
                href={user.role === "PRODUCER" ? "/studio" : "/library"}
                className="hidden sm:flex items-center gap-2 rounded-full border border-[#e5e5ea] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1d1d1f] hover:bg-[#f5f5f7] transition-colors"
              >
                <span>{user.displayName}</span>
                <Badge tone={user.role === "PRODUCER" ? "accent" : "neutral"}>
                  {user.role}
                </Badge>
              </Link>
              <Button
                variant="secondary"
                size="sm"
                isLoading={signingOut}
                onClick={handleLogout}
              >
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="primary" size="sm">
                  Get started
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
