"use client";

import { useMemo, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { LockNotice, useLock } from "@/components/auth/lock-notice";
import { attemptFailed, attemptStatus, attemptSucceeded, CLEARED_BY_SIGN_IN, withTriesLeft } from "@/lib/attempt-limits";
import { authError, emailProblem, isWrongSignIn } from "@/lib/auth-messages";
import { createClient } from "@/lib/supabase/client";

const field = "h-12 w-full rounded-md border-[1.5px] border-input bg-card px-3 text-base";

/**
 * Admin sign-in. After the password is accepted it also checks the role: an account without
 * admin or staff access is signed out again and told so. The server checks the role again on
 * every admin page and the database on every change, so this is a convenience, not the guard.
 */
export function AdminLoginForm({ next, denied, signedInEmail }: { next: string; denied: boolean; signedInEmail: string | null }) {
  const supabase = useMemo(() => createClient(), []);
  const [pending, setPending] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(
    denied ? `${signedInEmail ? `${signedInEmail} is` : "That account is"} not an admin or staff account. Sign in with an admin account.` : null,
  );

  // The wait after too many wrong passwords. It belongs to the email that was typed.
  const lock = useLock();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");
    setError(null);
    const emailWrong = emailProblem(email);
    if (emailWrong) return setError(emailWrong);
    if (!password) return setError("Enter your password.");

    setPending(true);
    // Still waiting after too many wrong passwords? Then even the right one has to wait.
    const gate = await attemptStatus(supabase, "password", email);
    if (!gate.allowed) {
      setPending(false);
      lock.start(gate.waitMs);
      return;
    }
    lock.clear();
    let { error: failure } = await supabase.auth.signInWithPassword({ email, password });
    // A tap made while the page is still starting up can fail for reasons that have nothing to
    // do with the password (the session store is still busy). Try once more before giving up.
    if (failure && !/invalid|rate|confirm/i.test(failure.message)) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      ({ error: failure } = await supabase.auth.signInWithPassword({ email, password }));
    }
    if (failure) {
      // Only a wrong email or password counts as a wrong try; a lost connection does not.
      const after = isWrongSignIn(failure.message) ? await attemptFailed(supabase, "password", email) : null;
      setPending(false);
      if (after && after.waitMs > 0) return lock.start(after.waitMs);
      return setError(withTriesLeft(authError(failure.message, "admin").message, after?.left ?? null));
    }
    await attemptSucceeded(supabase, CLEARED_BY_SIGN_IN);
    const { data: role } = await supabase.rpc("my_role");
    if (!role) {
      await supabase.auth.signOut();
      setPending(false);
      return setError("This account does not have admin access.");
    }
    window.location.assign(next);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div>
        <label htmlFor="admin-email" className="mb-1.5 block text-sm font-semibold">
          Email
        </label>
        <input id="admin-email" name="email" type="email" autoComplete="username" required className={field} />
      </div>
      <div>
        <label htmlFor="admin-password" className="mb-1.5 block text-sm font-semibold">
          Password
        </label>
        <div className="relative">
          <input id="admin-password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required className={`${field} pr-12`} />
          <button
            type="button"
            onClick={() => setShow((value) => !value)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
          >
            {show ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {lock.lock && <LockNotice lock={lock.lock} />}
      <button type="submit" disabled={pending} className="h-12 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground hover:bg-blue-700 disabled:opacity-60">
        {pending ? "Signing in" : "Sign in to admin"}
      </button>
    </form>
  );
}
