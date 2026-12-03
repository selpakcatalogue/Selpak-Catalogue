"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { mergeLocalCartToAccount } from "@/components/providers/shop-provider";
import { attemptFailed, attemptStatus, attemptSucceeded, CLEARED_BY_SIGN_IN, withTriesLeft } from "@/lib/attempt-limits";
import { authError, emailProblem, isWrongSignIn, passwordProblem, PASSWORD_RULE_HINT, safeNext } from "@/lib/auth-messages";
import { createClient } from "@/lib/supabase/client";
import { LockNotice, useLock } from "./lock-notice";
import { PasswordInput } from "./password-input";

const field = "h-12 w-full rounded-md border border-input bg-card px-3 text-base";
const label = "mb-1.5 block text-sm font-semibold";

/** The message under an input, wired to that input so a screen reader reads it out. */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-sm text-destructive">
      {message}
    </p>
  );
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
  // Coming back from an email link that no longer works, or a cancelled Google sign-in.
  const errorParam = params.get("error");
  const linkFailed = errorParam === "link";
  const oauthFailed = errorParam === "oauth" || errorParam === "oauth_cancelled";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [checkEmail, setCheckEmail] = useState<string | null>(null);
  // The wait after too many wrong passwords. It belongs to the email that was typed.
  const lock = useLock();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const fullName = String(form.get("full_name") ?? "").trim();

    setError(null);
    const problems: Record<string, string> = {};
    const emailWrong = emailProblem(email);
    if (emailWrong) problems.email = emailWrong;
    if (mode === "register") {
      if (fullName.length < 2) problems.full_name = "Enter your full name.";
      const passwordWrong = passwordProblem(password);
      if (passwordWrong) problems.password = passwordWrong;
    } else if (!password) {
      // The length rule is a rule for choosing a new password. At sign-in the shopper cannot
      // change it, so a password that fails the rule is simply a password that is not right.
      problems.password = "Enter your password.";
    }
    if (Object.keys(problems).length > 0) {
      setFieldErrors(problems);
      return;
    }
    setFieldErrors({});

    setPending(true);
    if (mode === "login") {
      // Still waiting after too many wrong passwords? Then even the right one has to wait.
      const gate = await attemptStatus(supabase, "password", email);
      if (!gate.allowed) {
        setPending(false);
        lock.start(gate.waitMs);
        return;
      }
      lock.clear();
    }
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
      // Only a wrong email or password counts as a wrong try; a lost connection does not.
      const after = mode === "login" && isWrongSignIn(result.error.message) ? await attemptFailed(supabase, "password", email) : null;
      setPending(false);
      if (after && after.waitMs > 0) {
        lock.start(after.waitMs);
        return;
      }
      const { message, field: fieldName } = authError(result.error.message, mode);
      const text = withTriesLeft(message, after?.left ?? null);
      if (fieldName) setFieldErrors({ [fieldName]: text });
      else setError(text);
      return;
    }
    if (!result.data.session || !result.data.user) {
      // Sign-up worked but the store asks people to confirm their email first.
      setPending(false);
      return setCheckEmail(email);
    }

    if (mode === "login") await attemptSucceeded(supabase, CLEARED_BY_SIGN_IN);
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
  const passwordDescribedBy = [mode === "register" ? "password-hint" : null, fieldErrors.password ? "password-error" : null].filter(Boolean).join(" ") || undefined;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {mode === "register" && (
        <div>
          <label htmlFor="full_name" className={label}>
            Full name
          </label>
          <input
            id="full_name"
            name="full_name"
            type="text"
            autoComplete="name"
            required
            aria-invalid={fieldErrors.full_name ? true : undefined}
            aria-describedby={fieldErrors.full_name ? "full_name-error" : undefined}
            className={field}
          />
          <FieldError id="full_name-error" message={fieldErrors.full_name} />
        </div>
      )}
      <div>
        <label htmlFor="email" className={label}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? "email-error" : undefined}
          className={field}
        />
        <FieldError id="email-error" message={fieldErrors.email} />
      </div>
      <div>
        <label htmlFor="password" className={label}>
          Password
        </label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          describedBy={passwordDescribedBy}
          invalid={Boolean(fieldErrors.password)}
          className={field}
        />
        {mode === "register" && (
          <p id="password-hint" className="mt-1.5 text-xs text-muted-foreground">
            {PASSWORD_RULE_HINT}
          </p>
        )}
        <FieldError id="password-error" message={fieldErrors.password} />
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {lock.lock && <LockNotice lock={lock.lock} />}
      {!error && !lock.lock && oauthFailed && (
        <p role="alert" className="rounded-md bg-warning-soft p-3 text-sm font-medium text-warning">
          Google sign-in was cancelled or could not finish. Try again, or use your email and password.
        </p>
      )}
      {!error && !lock.lock && linkFailed && (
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
