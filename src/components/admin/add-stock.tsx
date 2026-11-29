"use client";

import { useActionState } from "react";
import { addStock } from "@/lib/actions/admin";
import type { FormState } from "@/lib/validation";
import { inputClass } from "./ui";

const initial: FormState = { ok: false };

/** Inventory row: type how many arrived and add them to the stock. */
export function AddStock({ id, title }: { id: number; title: string }) {
  const [state, action, pending] = useActionState(addStock, initial);
  const fieldId = `add-stock-${id}`;
  return (
    <form action={action} className="flex flex-wrap items-center justify-end gap-2 md:justify-start">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={fieldId} className="sr-only">
        How many {title} arrived
      </label>
      <input id={fieldId} name="amount" type="number" inputMode="numeric" min={1} max={100000} step={1} required placeholder="+ qty" className={`${inputClass} tabular h-9 w-24`} />
      <button type="submit" disabled={pending} className="h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
        {pending ? "Adding" : "Add"}
        <span className="sr-only"> stock of {title}</span>
      </button>
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`w-full text-xs font-medium ${state.ok ? "text-success" : "text-destructive"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
