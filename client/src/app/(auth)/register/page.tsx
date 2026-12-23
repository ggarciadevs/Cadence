"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import type { UserRole } from "@/types/auth";

export default function RegisterPage() {
  const { user, isLoading, register } = useAuth();
  const router = useRouter();

  const [role, setRole] = useState<UserRole>("ARTIST");
  const [displayName, setDisplayName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(user.role === "PRODUCER" ? "/studio" : "/library");
    }
  }, [isLoading, router, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      const createdUser = await register({
        role,
        displayName,
        legalName,
        email,
        password,
      });
      router.push(createdUser.role === "PRODUCER" ? "/studio" : "/library");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.details) {
          setFieldErrors({
            displayName: err.details.displayName?.[0],
            legalName: err.details.legalName?.[0],
            email: err.details.email?.[0],
            password: err.details.password?.[0],
          });
        }
        setFormError(err.message);
      } else {
        setFormError("Unable to reach the server. Please try again.");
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
            Account Provisioning
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.03em] text-[#1A1A1A]">
            Create your{" "}
            <span className="font-serif italic font-medium text-[#2E4036]">account</span>
          </h1>
          <p className="mt-1 text-[13px] text-[#1A1A1A]/65">
            Account roles are fixed at signup to keep licensing clean.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <SegmentedControl<UserRole>
            label="Account role"
            value={role}
            onChange={setRole}
            options={[
              {
                value: "ARTIST",
                label: "Artist",
                description: "Browse & license beats",
              },
              {
                value: "PRODUCER",
                label: "Producer",
                description: "Upload & sell beats",
              },
            ]}
          />

          <Input
            label="Display name"
            placeholder={role === "PRODUCER" ? "e.g. Metro Labs" : "e.g. Nova"}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            error={fieldErrors.displayName}
            required
          />

          <Input
            label="Legal name"
            placeholder="Full legal name"
            hint="Used as the contracting party name on generated PDF license agreements."
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
            error={fieldErrors.legalName}
            required
          />

          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            required
          />

          <Input
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            required
            minLength={8}
          />

          {formError && (
            <div
              role="alert"
              className="rounded-2xl border border-[#CC5833]/35 bg-[#CC5833]/10 px-4 py-2.5 text-[13px] text-[#CC5833]"
            >
              {formError}
            </div>
          )}

          <Button type="submit" size="lg" isLoading={submitting} className="mt-2 w-full">
            Create {role === "PRODUCER" ? "Producer" : "Artist"} account
          </Button>
        </form>

        <p className="mt-6 text-center text-[13px] text-[#1A1A1A]/65">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#2E4036] hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
