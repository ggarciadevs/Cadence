"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const { user, isLoading, login } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(user.role === "PRODUCER" ? "/studio" : "/library");
    }
  }, [isLoading, router, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const signedInUser = await login({ email, password });
      router.push(signedInUser.role === "PRODUCER" ? "/studio" : "/library");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to reach the server. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 items-center px-4 pb-16 pt-28 sm:px-6">
      <Card className="w-full">
        <div className="mb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#CC5833]">
            Session Access
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.03em] text-[#1A1A1A]">
            Sign in to{" "}
            <span className="font-serif italic font-medium text-[#2E4036]">Cadence</span>
          </h1>
          <p className="mt-1 text-[13px] text-[#1A1A1A]/65">
            Access your studio uploads or licensed beat library.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-[#CC5833]/35 bg-[#CC5833]/10 px-4 py-2.5 text-[13px] text-[#CC5833]"
            >
              {error}
            </div>
          )}

          <Button type="submit" size="lg" isLoading={submitting} className="mt-2 w-full">
            Sign in
          </Button>
        </form>

        <p className="mt-6 text-center text-[13px] text-[#1A1A1A]/65">
          New to Cadence?{" "}
          <Link href="/register" className="font-semibold text-[#2E4036] hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
