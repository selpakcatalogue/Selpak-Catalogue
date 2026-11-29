"use client";

import { useActionState, useState } from "react";
import { purgeDeletedOrders, trashCancelledOrders } from "@/lib/actions/admin";
import type { FormState } from "@/lib/validation";
import { ConfirmSubmit, FormMessage, inputClass } from "./ui";

const initial: FormState = { ok: false };

/** On the Cancelled tab: move every cancelled order into Deleted orders. Nothing is lost; they can be put back. */
export function MoveCancelledToBin({ count }: { count: number }) {
  const [state, action] = useActionState(trashCancelledOrders, initial);
  return (
    <form action={action} className="panel flex flex-wrap items-center justify-between gap-3 p-4">
      <p className="text-sm text-muted-foreground">Finished with these? Move them to Deleted orders. You can put them back from there.</p>
      <ConfirmSubmit
        label={`Move all ${count} cancelled ${count === 1 ? "order" : "orders"} to Deleted orders`}
        question={`Move ${count} cancelled ${count === 1 ? "order" : "orders"} to Deleted orders?`}
        confirmLabel="Yes, move them"
        pendingLabel="Moving"
      />
      <FormMessage state={state} />
    </form>
  );
}

/**
 * Deleting for good. The admin must type their password again; this is the one action in the
 * admin panel that cannot be undone. With an orderId it removes that order, without one the whole bin.
 */
export function PurgeForm({ orderId, label, what }: { orderId?: number; label: string; what: string }) {
  const [state, action, pending] = useActionState(purgeDeletedOrders, initial);
  const [open, setOpen] = useState(false);
  const fieldId = `purge-password-${orderId ?? "all"}`;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-destructive hover:underline">
        {label}
      </button>
    );
  }

  return (
    <form action={action} className="w-full rounded-md bg-destructive-soft p-4">
      {orderId !== undefined && <input type="hidden" name="order_id" value={orderId} />}
      <p className="text-sm font-semibold text-destructive">Delete {what} for good? This cannot be undone.</p>
      <label htmlFor={fieldId} className="mb-1 mt-3 block text-sm font-semibold">
        Type your admin password to confirm
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <input
          id={fieldId}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={state.errors?.password ? true : undefined}
          aria-describedby={state.errors?.password ? `${fieldId}-error` : undefined}
          className={`${inputClass} max-w-64`}
        />
        <button type="submit" disabled={pending} className="h-10 rounded-full bg-destructive px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {pending ? "Deleting" : "Delete for good"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-full px-4 text-sm font-semibold hover:bg-card">
          Keep
        </button>
      </div>
      {state.errors?.password && (
        <p id={`${fieldId}-error`} role="alert" className="mt-2 text-sm font-medium text-destructive">
          {state.errors.password}
        </p>
      )}
      <div className="mt-2">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
