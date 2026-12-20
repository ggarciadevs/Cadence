"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import type { UserRole } from "@/types/auth";

interface RequireAuthProps {
  allowedRole?: UserRole;
  children: ReactNode;
}

export function RequireAuth({ allowedRole, children }: RequireAuthProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      router.replace("/login");
      return;
    }

    if (allowedRole && user.role !== allowedRole) {
      router.replace(user.role === "PRODUCER" ? "/studio" : "/library");
    }
  }, [allowedRole, isLoading, router, user]);

  if (isLoading || !user || (allowedRole && user.role !== allowedRole)) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-24">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#1d1d1f] border-t-transparent" />
      </div>
    );
  }

  return <>{children}</>;
}
