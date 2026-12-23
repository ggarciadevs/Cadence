"use client";

import { AudioWaveform } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";

export function Navbar() {
  const { user, isLoading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isHeroRoute = pathname === "/";

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 48);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
      router.push("/");
    } finally {
      setSigningOut(false);
    }
  }

  const isTransparentHero = isHeroRoute && !scrolled;

  return (
    <header className="fixed inset-x-0 top-4 z-40 flex justify-center px-4 pointer-events-none">
      <div
        className={`pointer-events-auto flex w-full max-w-5xl items-center justify-between rounded-full px-4 py-2 transition-all duration-500 sm:px-6 ${
          isTransparentHero
            ? "border border-white/15 bg-[#1A1A1A]/30 text-[#F2F0E9] backdrop-blur-md"
            : "border border-[#2E4036]/15 bg-white/65 text-[#2E4036] backdrop-blur-xl shadow-[0_8px_32px_rgba(26,26,26,0.08)]"
        }`}
      >
        <div className="flex items-center gap-7">
          <Link
            href="/"
            className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.03em]"
          >
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                isTransparentHero ? "bg-[#CC5833] text-[#F2F0E9]" : "bg-[#2E4036] text-[#F2F0E9]"
              }`}
            >
              <AudioWaveform className="h-3.5 w-3.5" />
            </span>
            <span>Cadence</span>
          </Link>

          <nav className="hidden sm:flex items-center gap-5 text-[13px] font-medium">
            <Link href="/catalog" className="opacity-80 transition-opacity hover:opacity-100">
              Catalog
            </Link>
            {user?.role === "PRODUCER" && (
              <Link href="/studio" className="opacity-80 transition-opacity hover:opacity-100">
                Studio
              </Link>
            )}
            {user?.role === "ARTIST" && (
              <Link href="/library" className="opacity-80 transition-opacity hover:opacity-100">
                Library
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {isLoading ? (
            <div className="h-8 w-28 animate-pulse rounded-full bg-current/10" />
          ) : user ? (
            <>
              <Link
                href={user.role === "PRODUCER" ? "/studio" : "/library"}
                className={`hidden sm:flex items-center gap-2 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
                  isTransparentHero
                    ? "border-white/20 bg-white/10 text-white hover:bg-white/15"
                    : "border-[#2E4036]/15 bg-[#F2F0E9]/80 text-[#1A1A1A] hover:bg-[#F2F0E9]"
                }`}
              >
                <span>{user.displayName}</span>
                <Badge tone={user.role === "PRODUCER" ? "signal" : "accent"}>
                  {user.role}
                </Badge>
              </Link>
              <Button
                variant={isTransparentHero ? "clay" : "secondary"}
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
                  Log in
                </Button>
              </Link>
              <Link href="/register">
                <Button variant={isTransparentHero ? "clay" : "primary"} size="sm">
                  Join Cadence
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
