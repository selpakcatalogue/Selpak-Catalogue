"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LockNotice, useLock } from "@/components/auth/lock-notice";
import { PasswordInput } from "@/components/auth/password-input";
import { attemptFailed, attemptStatus, attemptSucceeded, CLEARED_BY_SIGN_IN, withTriesLeft } from "@/lib/attempt-limits";
import { authError, emailProblem, isWrongCode, passwordMatchProblem, passwordProblem, PASSWORD_RULE_HINT, resetCodeError } from "@/lib/auth-messages";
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
  // Two separate waits: one for wrong codes, one for asking for too many emails.
  // Somebody who asked for too many emails may still type the code they already have.
  const codeLock = useLock();
  const sendLock = useLock();

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function sendCode(to: string): Promise<boolean> {
    setPending(true);
    // Every email counts, so nobody can fill an inbox with codes. The fifth is still sent; the sixth waits.
    const gate = await attemptFailed(supabase, "reset_send", to);
    if (!gate.allowed) {
      setPending(false);
      sendLock.start(gate.waitMs, "codes");
      return false;
    }
    sendLock.clear();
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
    const emailWrong = emailProblem(value);
    if (emailWrong) return setError(emailWrong);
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
    const passwordWrong = passwordProblem(password, "Enter your new password.");
    if (passwordWrong) errors.new_password = passwordWrong;
    else {
      const mismatch = passwordMatchProblem(password, again);
      if (mismatch) errors.confirm_password = mismatch;
    }
    setFieldErrors(errors);
    setError(null);
    setNotice(null);
    if (Object.keys(errors).length) return;

    setPending(true);
    // Still waiting after too many wrong codes? Then even the right code has to wait.
    const gate = await attemptStatus(supabase, "reset_code", email);
    if (!gate.allowed) {
      setPending(false);
      codeLock.start(gate.waitMs);
      return;
    }
    const { error: codeError } = await supabase.auth.verifyOtp({ email, token: code, type: "recovery" });
    if (codeError) {
      // Only a refused code counts as a wrong try; a busy server does not.
      const after = isWrongCode(codeError.message) ? await attemptFailed(supabase, "reset_code", email) : null;
      setPending(false);
      if (after && after.waitMs > 0) codeLock.start(after.waitMs);
      else setFieldErrors({ code: withTriesLeft(resetCodeError(codeError.message), after?.left ?? null) });
      return;
    }
    const { error: saveError } = await supabase.auth.updateUser({ password });
    if (saveError) {
      // The code was right, so the wrong-code count starts again.
      await attemptSucceeded(supabase, ["reset_code"]);
      setPending(false);
      // A password the server refuses can be too weak, the same as the old one, or too long.
      // Each one gets its own words instead of one message for all of them.
      const { message, field: fieldName } = authError(saveError.message, "reset");
      if (fieldName) setFieldErrors({ [fieldName]: message });
      else setError(message);
      // The one-time code was spent by the check above, so it cannot be used a second time.
      // Send a fresh one, otherwise the next attempt is refused with "that code is not right"
      // and the shopper never learns that the password was the real problem.
      if (await sendCode(email)) setNotice("We sent a new code so you can try again.");
      return;
    }
    // They proved the email is theirs: every count for it starts again, the sign-in one too.
    await attemptSucceeded(supabase, CLEARED_BY_SIGN_IN);
    // A full page load so every part of the site sees the new sign-in.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/account?password=changed");
  }

  async function onResend() {
    if (!email || wait > 0 || sendLock.locked) return;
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
        <NewPassword id="reset-new" name="new_password" label="New password" hint={PASSWORD_RULE_HINT} error={fieldErrors.new_password} />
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
        {codeLock.lock && <LockNotice lock={codeLock.lock} />}
        {sendLock.lock && <LockNotice lock={sendLock.lock} />}
        <button type="submit" disabled={pending || codeLock.locked} className={button}>
          {pending ? "Saving" : "Save new password"}
        </button>
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <button type="button" onClick={onResend} disabled={pending || wait > 0 || sendLock.locked} className="font-semibold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline">
            {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail(null);
              setFieldErrors({});
              setError(null);
              // The waits belong to the email address, so another address starts clean.
              codeLock.clear();
              sendLock.clear();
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
      {sendLock.lock && <LockNotice lock={sendLock.lock} />}
      {/* Not disabled while waiting: the wait belongs to one email, and another one may be typed. */}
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
