"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PasswordInput } from "@/components/auth/password-input";
import { createClient } from "@/lib/supabase/client";

const field = "h-12 w-full rounded-md border border-input bg-card px-3 text-base";
const button = "h-12 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60";
const RESEND_AFTER = 60;

function NewPassword({ id, name, label, hint, error }: { id: string; name: string; label: string; hint?: string; error?: string }) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <PasswordInput id={id} name={name} autoComplete="new-password" className={field} describedBy={describedBy} invalid={Boolean(error)} />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Forgot password with a one-time code:
 * 1. the customer gives their email and we send a code (the answer is the same whether or not the
 *    email has an account, so nobody can use this page to find out who shops here);
 * 2. they type the code and a new password on the same page, and are signed in.
 */
export function ForgotPasswordForm() {
  const supabase = useMemo(() => createClient(), []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [email, setEmail] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function sendCode(to: string): Promise<boolean> {
    setPending(true);
    const { error: failure } = await supabase.auth.resetPasswordForEmail(to);
    setPending(false);
    if (failure && (failure.status === 429 || failure.message.toLowerCase().includes("rate"))) {
      setError("Too many tries. Wait a minute and try again.");
      return false;
    }
    setWait(RESEND_AFTER);
    return true;
  }

  async function onEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("email") ?? "").trim().toLowerCase();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setError("Enter a valid email address.");
    if (await sendCode(value)) setEmail(value);
  }

  async function onReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email) return;
    const data = new FormData(event.currentTarget);
    const code = String(data.get("code") ?? "").replace(/\s/g, "");
    const password = String(data.get("new_password") ?? "");
    const again = String(data.get("confirm_password") ?? "");
    const errors: Record<string, string> = {};
    if (!/^\d{6,8}$/.test(code)) errors.code = "Enter the code from the email (only numbers).";
    if (password.length < 8) errors.new_password = "Use at least 8 characters.";
    else if (password.length > 72) errors.new_password = "Use at most 72 characters.";
    else if (password !== again) errors.confirm_password = "The two passwords do not match.";
    setFieldErrors(errors);
    setError(null);
    setNotice(null);
    if (Object.keys(errors).length) return;

    setPending(true);
    const { error: codeError } = await supabase.auth.verifyOtp({ email, token: code, type: "recovery" });
    if (codeError) {
      setPending(false);
      const expired = codeError.message.toLowerCase().includes("expired");
      setFieldErrors({ code: expired ? "This code has expired. Send a new one below." : "That code is not right. Check the email and try again." });
      return;
    }
    const { error: saveError } = await supabase.auth.updateUser({ password });
    if (saveError) {
      setPending(false);
      const same = saveError.message.toLowerCase().includes("different");
      setFieldErrors(same ? { new_password: "Choose a password you have not used here before." } : {});
      if (!same) setError("Could not save the new password. Try again.");
      return;
    }
    // A full page load so every part of the site sees the new sign-in.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/account?password=changed");
  }

  async function onResend() {
    if (!email || wait > 0) return;
    setError(null);
    setNotice(null);
    if (await sendCode(email)) setNotice("A new code is on its way.");
  }

  if (email) {
    return (
      <form onSubmit={onReset} noValidate className="space-y-4">
        <div role="status" className="rounded-md bg-success-soft p-4 text-sm">
          If an account uses <strong>{email}</strong>, we have sent it a code. It works for one hour. Not in your inbox? Look in spam.
        </div>
        <div>
          <label htmlFor="reset-code" className="mb-1.5 block text-sm font-semibold">
            Code from the email
          </label>
          <input
            id="reset-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            required
            className={`${field} tabular tracking-[0.3em]`}
            aria-invalid={fieldErrors.code ? true : undefined}
            aria-describedby={fieldErrors.code ? "reset-code-error" : undefined}
          />
          {fieldErrors.code && (
            <p id="reset-code-error" className="mt-1 text-sm text-destructive">
              {fieldErrors.code}
            </p>
          )}
        </div>
        <NewPassword id="reset-new" name="new_password" label="New password" hint="At least 8 characters." error={fieldErrors.new_password} />
        <NewPassword id="reset-again" name="confirm_password" label="New password again" error={fieldErrors.confirm_password} />
        {error && (
          <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm font-medium text-success">
            {notice}
          </p>
        )}
        <button type="submit" disabled={pending} className={button}>
          {pending ? "Saving" : "Save new password"}
        </button>
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <button type="button" onClick={onResend} disabled={pending || wait > 0} className="font-semibold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline">
            {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail(null);
              setFieldErrors({});
              setError(null);
            }}
            className="font-semibold text-primary hover:underline"
          >
            Use another email
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={onEmail} noValidate className="space-y-4">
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
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Sending" : "Send me a code"}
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
