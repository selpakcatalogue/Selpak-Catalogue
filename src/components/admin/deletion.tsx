"use client";

import { useActionState, useState } from "react";
import { purgeFromBin, requestDeletion } from "@/lib/actions/admin";
import type { FormState } from "@/lib/validation";
import { FormMessage, inputClass } from "./ui";

const initial: FormState = { ok: false };

/**
 * The delete control for a product or category.
 * Staff: a reason is required, the item is hidden and an admin decides.
 * Admin: the item goes to the Recycle Bin, where it can be restored.
 * Nothing is removed for good from here.
 */
export function DeletionControl({
  entity,
  id,
  label,
  isAdmin,
  pendingSince,
}: {
  entity: "product" | "category";
  id: number;
  label: string;
  isAdmin: boolean;
  /** Set when a request for this item is already waiting. */
  pendingSince?: string | null;
}) {
  const [state, action, pending] = useActionState(requestDeletion, initial);
  const [open, setOpen] = useState(false);
  const fieldId = `deletion-reason-${entity}-${id}`;

  if (pendingSince) {
    return (
      <p role="status" className="rounded-md bg-warning-soft p-3 text-sm text-warning">
        A deletion request is waiting for an admin (sent {pendingSince}). The {entity} is hidden from the store meanwhile.
      </p>
    );
  }
  if (state.ok) {
    return (
      <p role="status" className="rounded-md bg-success-soft p-3 text-sm font-medium text-success">
        {state.message}
      </p>
    );
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-destructive hover:underline">
        {isAdmin ? `Delete ${entity}` : `Request deletion`}
      </button>
    );
  }

  return (
    <form action={action} className="space-y-3 rounded-md bg-destructive-soft p-4">
      <input type="hidden" name="entity" value={entity} />
      <input type="hidden" name="id" value={id} />
      <p className="text-sm font-semibold text-destructive">
        {isAdmin
          ? `Move "${label}" to the Recycle Bin? It disappears from the store; you can restore it from the Recycle Bin.`
          : `Ask an admin to delete "${label}"? It is hidden from the store until they decide.`}
      </p>
      <div>
        <label htmlFor={fieldId} className="mb-1 block text-sm font-semibold">
          Reason {isAdmin && <span className="font-normal text-muted-foreground">(optional)</span>}
        </label>
        <input
          id={fieldId}
          name="reason"
          maxLength={500}
          className={`${inputClass} max-w-md`}
          aria-invalid={state.errors?.reason ? true : undefined}
          aria-describedby={state.errors?.reason ? `${fieldId}-error` : undefined}
        />
        {state.errors?.reason && (
          <p id={`${fieldId}-error`} className="mt-1 text-sm text-destructive">
            {state.errors.reason}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="h-10 rounded-full bg-destructive px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {pending ? "Sending" : isAdmin ? "Move to Recycle Bin" : "Send request"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-full px-4 text-sm font-semibold hover:bg-card">
          Keep it
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Recycle Bin: remove a product or category for good. Asks for the admin's password again. */
export function PurgeItem({ entity, id, label }: { entity: "product" | "category"; id: number; label: string }) {
  const [state, action, pending] = useActionState(purgeFromBin, initial);
  const [open, setOpen] = useState(false);
  const fieldId = `purge-${entity}-${id}`;

  if (state.ok) {
    return (
      <p role="status" className="text-sm font-medium text-success">
        {state.message}
      </p>
    );
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-destructive hover:underline">
        Delete for good<span className="sr-only">: {label}</span>
      </button>
    );
  }
  return (
    <form action={action} className="w-full rounded-md bg-destructive-soft p-4">
      <input type="hidden" name="entity" value={entity} />
      <input type="hidden" name="id" value={id} />
      <p className="text-sm font-semibold text-destructive">Delete &quot;{label}&quot; for good? This cannot be undone.</p>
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
