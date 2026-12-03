"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/validation";

export const inputClass = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm aria-invalid:border-destructive";
export const primaryButton = "inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60";
export const quietButton = "inline-flex h-10 items-center justify-center rounded-full border border-input bg-card px-5 text-sm font-semibold hover:bg-secondary disabled:opacity-60";

/** A labelled form field with its hint and error message wired up for screen readers. */
export function Field({
  name,
  label,
  state,
  hint,
  className,
  children,
  id,
  ...input
}: {
  name: string;
  label: string;
  state?: FormState;
  hint?: string;
  className?: string;
  children?: React.ReactNode;
  /** Needed when the same form appears more than once on a page. Defaults to `field-<name>`. */
  id?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name" | "className" | "children" | "id">) {
  const error = state?.errors?.[name];
  const fieldId = id ?? `field-${name}`;
  const describedBy = [error ? `${fieldId}-error` : null, hint ? `${fieldId}-hint` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      {children ?? <input id={fieldId} name={name} className={inputClass} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />}
      {hint && (
        <p id={`${fieldId}-hint`} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${fieldId}-error`} className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function Toggle({ name, label, hint, defaultChecked }: { name: string; label: string; hint?: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-5 accent-primary" />
      <span className="text-sm">
        <span className="font-semibold">{label}</span>
        {hint && <span className="block text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

export function SubmitButton({
  children,
  pendingText = "Saving",
  className,
  disabled = false,
  pending: controlledPending,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  /** Hold the form back for a moment, for example while photos are being prepared. */
  disabled?: boolean;
  pending?: boolean;
}) {
  const { pending: statusPending } = useFormStatus();
  const pending = controlledPending ?? statusPending;
  return (
    <button type="submit" disabled={pending || disabled} className={cn(primaryButton, className)}>
      {pending ? pendingText : children}
    </button>
  );
}

/** Shows the result of a form action: a toast for success, an inline alert for problems. */
export function FormMessage({ state }: { state: FormState }) {
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);
  if (state.ok || !state.message) return null;
  return (
    <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
      {state.message}
    </p>
  );
}

/** A button for a risky action that asks once more before it submits its form. */
export function ConfirmSubmit({
  label,
  question,
  confirmLabel,
  pendingLabel = "Deleting",
  className,
}: {
  label: string;
  question: string;
  confirmLabel: string;
  pendingLabel?: string;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const { pending } = useFormStatus();
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={cn("text-sm font-semibold text-destructive hover:underline", className)}>
        {label}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-3 rounded-md bg-destructive-soft px-3 py-2 text-sm">
      <span>{question}</span>
      <button type="submit" disabled={pending} className="font-semibold text-destructive underline">
        {pending ? pendingLabel : confirmLabel}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="font-semibold">
        Keep
      </button>
    </span>
  );
}
