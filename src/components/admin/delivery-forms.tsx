"use client";

import { useActionState } from "react";
import { saveDeliveryArea, saveDeliverySettings } from "@/lib/actions/admin-delivery";
import type { StoreSettings } from "@/lib/types";
import type { FormState } from "@/lib/validation";
import { Field, FormMessage, inputClass, SubmitButton } from "./ui";

const initial: FormState = { ok: false };
const choice = "flex cursor-pointer items-start gap-3 rounded-lg border p-4 has-checked:border-primary has-checked:bg-accent";

/** The general rule: deliver everywhere, or only to the PIN codes listed below; and the usual delivery time. */
export function DeliverySettingsForm({ settings }: { settings: Pick<StoreSettings, "delivery_mode" | "delivery_days_min" | "delivery_days_max"> }) {
  const [state, action] = useActionState(saveDeliverySettings, initial);
  return (
    <form action={action} noValidate className="space-y-5 panel p-5">
      <fieldset>
        <legend className="mb-3 text-lg font-bold">Where do you deliver?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={choice}>
            <input type="radio" name="delivery_mode" value="everywhere" defaultChecked={settings.delivery_mode === "everywhere"} className="mt-1 size-4 accent-primary" />
            <span className="text-sm">
              <span className="block font-semibold">Everywhere in India</span>
              Every PIN code can order, except the ones you mark below as “Do not deliver”.
            </span>
          </label>
          <label className={choice}>
            <input type="radio" name="delivery_mode" value="listed" defaultChecked={settings.delivery_mode === "listed"} className="mt-1 size-4 accent-primary" />
            <span className="text-sm">
              <span className="block font-semibold">Only the PIN codes listed below</span>
              Any other PIN code sees “We do not deliver there yet” and cannot order.
            </span>
          </label>
        </div>
        {state.errors?.delivery_mode && <p className="mt-2 text-sm text-destructive">{state.errors.delivery_mode}</p>}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="delivery_days_min" label="Fastest delivery (days)" state={state} defaultValue={settings.delivery_days_min} type="number" inputMode="numeric" min={0} max={60} step={1} required />
        <Field
          name="delivery_days_max"
          label="Slowest delivery (days)"
          state={state}
          defaultValue={settings.delivery_days_max}
          type="number"
          inputMode="numeric"
          min={0}
          max={60}
          step={1}
          required
          hint="Shoppers see “Delivery in 3 to 7 days” on the product page and at checkout."
        />
      </div>

      <FormMessage state={state} />
      <SubmitButton>Save delivery settings</SubmitButton>
    </form>
  );
}

/** Adds a rule for one PIN code or for all PIN codes that start with the same digits. */
export function DeliveryAreaForm() {
  const [state, action] = useActionState(saveDeliveryArea, initial);
  return (
    <form action={action} noValidate className="space-y-4 panel p-5" key={state.ok ? state.message : "form"}>
      <h2 className="text-lg font-bold">Add a PIN code rule</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="prefix"
          label="PIN code, or its first digits"
          state={state}
          required
          inputMode="numeric"
          maxLength={6}
          placeholder="400 or 400001"
          hint="400 covers every PIN code that starts with 400. A full PIN code covers only that one. The longest match wins."
        />
        <Field name="label" label="Area name (optional)" state={state} maxLength={60} placeholder="Mumbai" hint="Shown to the shopper next to the PIN code." />
        <Field name="is_serviceable" label="Do you deliver there?" state={state}>
          <select id="field-is_serviceable" name="is_serviceable" defaultValue="yes" className={inputClass}>
            <option value="yes">Yes, deliver</option>
            <option value="no">No, do not deliver</option>
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field name="days_min" label="Fastest (days)" state={state} type="number" inputMode="numeric" min={0} max={60} step={1} />
          <Field name="days_max" label="Slowest (days)" state={state} type="number" inputMode="numeric" min={0} max={60} step={1} />
          <p className="col-span-2 -mt-1 text-xs text-muted-foreground">Leave the days empty to use the usual delivery time above.</p>
        </div>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Add rule</SubmitButton>
    </form>
  );
}
