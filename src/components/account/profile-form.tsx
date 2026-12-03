"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { useShop } from "@/components/providers/shop-provider";
import { updateProfile } from "@/lib/actions/account";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import type { FormState } from "@/lib/validation";

const field = "h-11 w-full rounded-md border border-input bg-card px-3 text-base aria-invalid:border-destructive";
const labelClass = "mb-1 block text-sm font-semibold";
const initial: FormState = { ok: false };

export function ProfileForm({ fullName, phone, email }: { fullName: string; phone: string; email: string }) {
  const [state, action, pending] = useActionState(updateProfile, initial);

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Profile saved.");
  }, [state]);

  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} noValidate className="grid max-w-xl gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <p className={labelClass}>Email</p>
        <p className="text-base text-muted-foreground">{email}</p>
      </div>
      <div>
        <label htmlFor="profile-name" className={labelClass}>
          Full name
        </label>
        <input id="profile-name" name="full_name" type="text" defaultValue={fullName} autoComplete="name" required className={field} aria-invalid={state.errors?.full_name ? true : undefined} />
        {state.errors?.full_name && <p className="mt-1 text-sm text-destructive">{state.errors.full_name}</p>}
      </div>
      <div>
        <label htmlFor="profile-phone" className={labelClass}>
          Mobile number
        </label>
        <input id="profile-phone" name="phone" defaultValue={phone} type="tel" inputMode="numeric" autoComplete="tel-national" className={field} aria-invalid={state.errors?.phone ? true : undefined} />
        {state.errors?.phone && <p className="mt-1 text-sm text-destructive">{state.errors.phone}</p>}
      </div>
      {state.message && !state.ok && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive sm:col-span-2">
          {state.message}
        </p>
      )}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
          {pending ? "Saving" : "Save profile"}
        </button>
      </div>
    </form>
  );
}

export function SignOutButton() {
  const { signOut } = useShop();
  return (
    <button
      type="button"
      onClick={async () => {
        await signOut();
        // Full page load on purpose, so nothing from the signed-in session stays in memory.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/");
      }}
      className="h-10 rounded-full border border-input px-5 text-sm font-semibold hover:bg-secondary"
    >
      Sign out
    </button>
  );
}
