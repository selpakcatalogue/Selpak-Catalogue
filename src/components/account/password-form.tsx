"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

const field = "h-11 w-full rounded-md border border-input bg-card px-3 text-base aria-invalid:border-destructive";
const labelClass = "mb-1 block text-sm font-semibold";

/** Lets a signed-in person choose a new password. Works for customers, staff and admins alike. */
export function PasswordForm() {
  const supabase = useMemo(() => createClient(), []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get("new_password") ?? "");
    const again = String(data.get("confirm_password") ?? "");

    setError(null);
    if (password.length < 8) return setError("Use a password with at least 8 characters.");
    if (password !== again) return setError("The two passwords do not match. Type the same password in both boxes.");

    setPending(true);
    const { error: failure } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (failure) {
      const message = failure.message.toLowerCase();
      return setError(
        message.includes("different") || message.includes("same")
          ? "Choose a password that is different from your current one."
          : message.includes("weak") || message.includes("password")
            ? "Choose a stronger password with at least 8 characters."
            : "Could not change the password. Sign out, sign in again and retry.",
      );
    }
    form.reset();
    toast.success("Password changed. Use the new password next time you sign in.");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="new-password" className={labelClass}>
          New password
        </label>
        <input id="new-password" name="new_password" type="password" autoComplete="new-password" minLength={8} required aria-describedby="new-password-hint" className={field} />
        <p id="new-password-hint" className="mt-1 text-xs text-muted-foreground">
          At least 8 characters.
        </p>
      </div>
      <div>
        <label htmlFor="confirm-password" className={labelClass}>
          Type it again
        </label>
        <input id="confirm-password" name="confirm_password" type="password" autoComplete="new-password" minLength={8} required className={field} />
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive sm:col-span-2">
          {error}
        </p>
      )}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-blue-700 disabled:opacity-60">
          {pending ? "Saving" : "Change password"}
        </button>
      </div>
    </form>
  );
}
