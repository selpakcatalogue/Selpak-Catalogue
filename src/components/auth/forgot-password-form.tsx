"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const field = "h-12 w-full rounded-md border border-input bg-card px-3 text-base";

/**
 * Sends a "choose a new password" link. The answer is the same whether or not the email has an
 * account, so nobody can use this page to find out who shops here.
 */
export function ForgotPasswordForm() {
  const supabase = useMemo(() => createClient(), []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim().toLowerCase();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Enter a valid email address.");
    setPending(true);
    const { error: failure } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/account/profile?reset=1")}`,
    });
    setPending(false);
    if (failure && (failure.status === 429 || failure.message.toLowerCase().includes("rate"))) {
      return setError("Too many tries. Wait a minute and try again.");
    }
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div role="status" className="space-y-3 rounded-lg bg-success-soft p-6">
        <p className="font-heading text-xl font-semibold">Check your email</p>
        <p className="text-sm">
          If an account uses <strong>{sentTo}</strong>, we have sent it a link to choose a new password. Open the link on this phone or
          computer within one hour.
        </p>
        <p className="text-sm">
          No email after a few minutes? Look in the spam folder, or{" "}
          <Link href="/contact" className="font-semibold text-primary underline-offset-4 hover:underline">
            contact us
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div>
        <label htmlFor="reset-email" className="mb-1.5 block text-sm font-semibold">
          Email
        </label>
        <input id="reset-email" name="email" type="email" autoComplete="email" inputMode="email" required className={field} aria-invalid={error ? true : undefined} />
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="h-12 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
        {pending ? "Sending" : "Send me a link"}
      </button>
      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
