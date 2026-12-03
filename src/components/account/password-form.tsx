"use client";

import { useActionState } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { PASSWORD_RULE_HINT } from "@/lib/auth-messages";
import { changePassword } from "@/lib/actions/account";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import type { FormState } from "@/lib/validation";

const field = "h-11 w-full rounded-md border border-input bg-card px-3 text-base aria-invalid:border-destructive";
const labelClass = "mb-1 block text-sm font-semibold";
const initial: FormState = { ok: false };

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-sm text-destructive">
      {message}
    </p>
  );
}

/**
 * Choose a new password. The current one is asked for, except just after opening a
 * "forgot password" email link (recovery), when the person cannot know it.
 */
export function PasswordForm({ recovery = false }: { recovery?: boolean }) {
  const [state, action, pending] = useActionState(changePassword, initial);
  const e = state.errors ?? {};

  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} noValidate className="grid max-w-xl gap-4 sm:grid-cols-2" key={state.ok ? "done" : "editing"}>
      {!recovery && (
        <div className="sm:col-span-2 sm:max-w-[calc(50%-0.5rem)]">
          <label htmlFor="current-password" className={labelClass}>
            Current password
          </label>
          <PasswordInput id="current-password" name="current_password" autoComplete="current-password" className={field} invalid={Boolean(e.current_password)} describedBy={e.current_password ? "current-password-error" : undefined} />
          <FieldError id="current-password-error" message={e.current_password} />
        </div>
      )}
      <div>
        <label htmlFor="new-password" className={labelClass}>
          New password
        </label>
        <PasswordInput
          id="new-password"
          name="new_password"
          autoComplete="new-password"
          className={field}
          invalid={Boolean(e.new_password)}
          describedBy={e.new_password ? "new-password-error new-password-hint" : "new-password-hint"}
        />
        <p id="new-password-hint" className="mt-1 text-xs text-muted-foreground">
          {PASSWORD_RULE_HINT}
        </p>
        <FieldError id="new-password-error" message={e.new_password} />
      </div>
      <div>
        <label htmlFor="confirm-password" className={labelClass}>
          Type it again
        </label>
        <PasswordInput id="confirm-password" name="confirm_password" autoComplete="new-password" className={field} invalid={Boolean(e.confirm_password)} describedBy={e.confirm_password ? "confirm-password-error" : undefined} />
        <FieldError id="confirm-password-error" message={e.confirm_password} />
      </div>
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`rounded-md p-3 text-sm font-medium sm:col-span-2 ${state.ok ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive"}`}>
          {state.message}
        </p>
      )}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-blue-700 disabled:opacity-60">
          {pending ? "Saving" : recovery ? "Save new password" : "Change password"}
        </button>
      </div>
    </form>
  );
}
