"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { saveAddress } from "@/lib/actions/account";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import { INDIAN_STATES, type FormState } from "@/lib/validation";

export interface AddressValues {
  id?: number;
  full_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
}

const field = "h-11 w-full rounded-md border border-input bg-card px-3 text-base aria-invalid:border-destructive";
const labelClass = "mb-1 block text-sm font-semibold";
const initial: FormState = { ok: false };

export function AddressForm({ address, onSaved }: { address?: AddressValues; onSaved?: () => void }) {
  const [state, action, pending] = useActionState(saveAddress, initial);
  const formRef = useRef<HTMLFormElement>(null);
  const prefix = address?.id ? `address-${address.id}` : "address-new";

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Address saved.");
      if (!address?.id) formRef.current?.reset();
      onSaved?.();
    }
    // Run once per submit result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const error = (name: string) =>
    state.errors?.[name] ? (
      <p id={`${prefix}-${name}-error`} className="mt-1 text-sm text-destructive">
        {state.errors[name]}
      </p>
    ) : null;
  const invalid = (name: string) => ({
    "aria-invalid": state.errors?.[name] ? true : undefined,
    "aria-describedby": state.errors?.[name] ? `${prefix}-${name}-error` : undefined,
  });

  return (
    <form ref={formRef} action={action} onSubmit={keepValuesSubmit(action)} noValidate className="grid gap-4 sm:grid-cols-2">
      {address?.id && <input type="hidden" name="id" value={address.id} />}
      <div>
        <label htmlFor={`${prefix}-full_name`} className={labelClass}>
          Full name
        </label>
        <input id={`${prefix}-full_name`} name="full_name" type="text" defaultValue={address?.full_name} autoComplete="name" required className={field} {...invalid("full_name")} />
        {error("full_name")}
      </div>
      <div>
        <label htmlFor={`${prefix}-phone`} className={labelClass}>
          Mobile number
        </label>
        <input id={`${prefix}-phone`} name="phone" defaultValue={address?.phone} type="tel" inputMode="numeric" autoComplete="tel-national" required className={field} {...invalid("phone")} />
        {error("phone")}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${prefix}-line1`} className={labelClass}>
          House number and street
        </label>
        <input id={`${prefix}-line1`} name="line1" defaultValue={address?.line1} autoComplete="address-line1" required className={field} {...invalid("line1")} />
        {error("line1")}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${prefix}-line2`} className={labelClass}>
          Area or landmark <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input id={`${prefix}-line2`} name="line2" defaultValue={address?.line2 ?? ""} autoComplete="address-line2" className={field} {...invalid("line2")} />
        {error("line2")}
      </div>
      <div>
        <label htmlFor={`${prefix}-city`} className={labelClass}>
          City
        </label>
        <input id={`${prefix}-city`} name="city" defaultValue={address?.city} autoComplete="address-level2" required className={field} {...invalid("city")} />
        {error("city")}
      </div>
      <div>
        <label htmlFor={`${prefix}-pincode`} className={labelClass}>
          PIN code
        </label>
        <input id={`${prefix}-pincode`} name="pincode" defaultValue={address?.pincode} inputMode="numeric" autoComplete="postal-code" maxLength={6} required className={field} {...invalid("pincode")} />
        {error("pincode")}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${prefix}-state`} className={labelClass}>
          State
        </label>
        <select id={`${prefix}-state`} name="state" defaultValue={address?.state ?? ""} autoComplete="address-level1" required className={field} {...invalid("state")}>
          <option value="" disabled>
            Choose a state
          </option>
          {INDIAN_STATES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        {error("state")}
      </div>

      {state.message && !state.ok && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive sm:col-span-2">
          {state.message}
        </p>
      )}

      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
          {pending ? "Saving" : "Save address"}
        </button>
      </div>
    </form>
  );
}
