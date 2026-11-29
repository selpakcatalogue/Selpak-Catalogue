"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { mergeLocalCartToAccount } from "@/components/providers/shop-provider";
import { createClient } from "@/lib/supabase/client";
import { PasswordInput } from "./password-input";

const field = "h-12 w-full rounded-md border border-input bg-card px-3 text-base";
const label = "mb-1.5 block text-sm font-semibold";

/** Only allow moving to a page on this site after signing in. */
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/account";
}

function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Email or password is not correct.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists. Sign in instead.";
  if (m.includes("email not confirmed")) return "Confirm your email first. Open the link we sent to your inbox.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many tries. Wait a minute and try again.";
  if (m.includes("password")) return "Use a password with at least 8 characters.";
  if (m.includes("invalid") && m.includes("email")) return "Enter a valid email address.";
  return "Something went wrong. Check your connection and try again.";
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const supabase = useMemo(() => createClient(), []);
  // The address bar is the source of truth for where to go after signing in.
  const search = useSyncExternalStore(
    () => () => {},
    () => window.location.search,
    () => "",
  );
  const params = new URLSearchParams(search);
  const next = safeNext(params.get("next"));
  // Coming back from an email link that no longer works (used, expired or opened in another browser).
  const linkFailed = params.get("error") === "link";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const fullName = String(form.get("full_name") ?? "").trim();

    setError(null);
    if (mode === "register" && fullName.length < 2) return setError("Enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Use a password with at least 8 characters.");

    setPending(true);
    const result =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: {
              data: { full_name: fullName },
              emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
            },
          });

    if (result.error) {
      setPending(false);
      return setError(friendlyError(result.error.message));
    }
    if (!result.data.session || !result.data.user) {
      // Sign-up worked but the store asks people to confirm their email first.
      setPending(false);
      return setCheckEmail(email);
    }

    await mergeLocalCartToAccount(supabase, result.data.user.id);
    // A full page load, not a client-side move: pages fetched ahead of time while signed out
    // (for example /account answering "please sign in") must not be reused after signing in.
    window.location.assign(next);
  }

  if (checkEmail) {
    return (
      <div role="status" className="rounded-lg bg-success-soft p-6">
        <p className="font-heading text-xl font-semibold">Check your email</p>
        <p className="mt-2 text-sm">
          We sent a link to <strong>{checkEmail}</strong>. Open it to finish creating your account.
        </p>
      </div>
    );
  }

  const other = mode === "login" ? "/register" : "/login";
  const otherHref = next === "/account" ? other : `${other}?next=${encodeURIComponent(next)}`;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {mode === "register" && (
        <div>
          <label htmlFor="full_name" className={label}>
            Full name
          </label>
          <input id="full_name" name="full_name" type="text" autoComplete="name" required className={field} />
        </div>
      )}
      <div>
        <label htmlFor="email" className={label}>
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required className={field} />
      </div>
      <div>
        <label htmlFor="password" className={label}>
          Password
        </label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          describedBy={mode === "register" ? "password-hint" : undefined}
          className={field}
        />
        {mode === "register" && (
          <p id="password-hint" className="mt-1.5 text-xs text-muted-foreground">
            At least 8 characters.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {!error && linkFailed && (
        <p role="alert" className="rounded-md bg-warning-soft p-3 text-sm font-medium text-warning">
          That email link has expired or was opened in another browser. Sign in, or{" "}
          <Link href="/forgot-password" className="font-semibold underline">
            ask for a new link
          </Link>
          .
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        {pending ? "Please wait" : mode === "login" ? "Sign in" : "Create account"}
      </button>

      <p className="text-center text-sm text-muted-foreground">
        {mode === "login" ? "New here? " : "Already have an account? "}
        <Link href={otherHref} className="font-semibold text-primary underline-offset-4 hover:underline">
          {mode === "login" ? "Create an account" : "Sign in"}
        </Link>
      </p>
      {mode === "login" && (
        <p className="text-center text-sm">
          <Link href="/forgot-password" className="font-semibold text-primary underline-offset-4 hover:underline">
            Forgot your password?
          </Link>
        </p>
      )}
    </form>
  );
}
