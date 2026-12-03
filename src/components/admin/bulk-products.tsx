"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { bulkProducts } from "@/lib/actions/admin";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import type { FormState } from "@/lib/validation";
import { inputClass } from "./ui";

const initial: FormState = { ok: false };
export const BULK_FORM_ID = "bulk-products";

/** The row checkboxes live in the table and join this form through form="bulk-products". */
const rowBoxes = () => [...document.querySelectorAll<HTMLInputElement>(`input[form="${BULK_FORM_ID}"][name="ids"]`)];

/**
 * Tick products in the list, then apply one change to all of them.
 * Staff can only ask for deletion (with a reason); an admin's delete moves them to the Recycle Bin.
 */
export function BulkProducts({ categories, isAdmin }: { categories: { id: number; label: string }[]; isAdmin: boolean }) {
  const [state, action, pending] = useActionState(bulkProducts, initial);
  const [selected, setSelected] = useState(0);
  const [onPage, setOnPage] = useState(0);
  const [choice, setChoice] = useState("");
  const allBox = useRef<HTMLInputElement>(null);

  // Keep the count in step with the row checkboxes.
  useEffect(() => {
    const count = () => {
      const boxes = rowBoxes();
      const ticked = boxes.filter((b) => b.checked).length;
      setSelected(ticked);
      setOnPage(boxes.length);
      if (allBox.current) {
        allBox.current.checked = boxes.length > 0 && ticked === boxes.length;
        allBox.current.indeterminate = ticked > 0 && ticked < boxes.length;
      }
    };
    count();
    const onChange = (event: Event) => {
      if (event.target instanceof HTMLInputElement && event.target.getAttribute("form") === BULK_FORM_ID) count();
    };
    document.addEventListener("change", onChange);
    // Rows change when the list moves to another page or is filtered.
    const observer = new MutationObserver(count);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener("change", onChange);
      observer.disconnect();
    };
  }, []);

  // After a change went through, start again with nothing ticked.
  const [handled, setHandled] = useState(state);
  if (handled !== state) {
    setHandled(state);
    if (state.ok) {
      setSelected(0);
      setChoice("");
    }
  }
  useEffect(() => {
    if (!state.ok) return;
    rowBoxes().forEach((b) => (b.checked = false));
    if (allBox.current) {
      allBox.current.checked = false;
      allBox.current.indeterminate = false;
    }
  }, [state]);

  const tickAll = (checked: boolean) => {
    rowBoxes().forEach((b) => (b.checked = checked));
    setSelected(checked ? rowBoxes().length : 0);
  };

  const products = `${selected} ${selected === 1 ? "product" : "products"}`;

  return (
    <form id={BULK_FORM_ID} action={action} onSubmit={keepValuesSubmit(action)} className="panel space-y-3 p-4" aria-labelledby="bulk-heading">
      <h2 id="bulk-heading" className="sr-only">
        Change many products at once
      </h2>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input ref={allBox} type="checkbox" className="size-4 accent-primary" onChange={(event) => tickAll(event.target.checked)} disabled={onPage === 0} />
          Select all on this page
        </label>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {selected === 0 ? "Tick products in the list to change many at once." : `${products} ticked`}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-52">
          <label htmlFor="bulk-action" className="mb-1 block text-sm font-semibold">
            With the ticked products
          </label>
          <select
            id="bulk-action"
            name="bulk_action"
            value={choice}
            onChange={(event) => setChoice(event.target.value)}
            className={inputClass}
            aria-invalid={state.errors?.bulk_action ? true : undefined}
          >
            <option value="" disabled>
              Choose what to do
            </option>
            <option value="show">Put on sale</option>
            <option value="hide">Hide from the store</option>
            <option value="stock">Set stock to…</option>
            <option value="category">Move to category…</option>
            <option value="delete">{isAdmin ? "Move to Recycle Bin" : "Ask an admin to delete"}</option>
          </select>
        </div>

        {choice === "stock" && (
          <div>
            <label htmlFor="bulk-stock" className="mb-1 block text-sm font-semibold">
              New stock
            </label>
            <input id="bulk-stock" name="bulk_stock" type="number" inputMode="numeric" min={0} max={100000} step={1} required className={`${inputClass} w-28`} aria-invalid={state.errors?.bulk_stock ? true : undefined} />
          </div>
        )}
        {choice === "category" && (
          <div className="min-w-52">
            <label htmlFor="bulk-category" className="mb-1 block text-sm font-semibold">
              Category
            </label>
            <select id="bulk-category" name="bulk_category" defaultValue="" required className={inputClass} aria-invalid={state.errors?.bulk_category ? true : undefined}>
              <option value="" disabled>
                Choose a category
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        )}
        {choice === "delete" && (
          <div className="min-w-52 flex-1">
            <label htmlFor="bulk-reason" className="mb-1 block text-sm font-semibold">
              Reason {isAdmin && <span className="font-normal text-muted-foreground">(optional)</span>}
            </label>
            <input id="bulk-reason" name="bulk_reason" maxLength={500} required={!isAdmin} className={inputClass} aria-invalid={state.errors?.bulk_reason ? true : undefined} />
          </div>
        )}

        <button
          type="submit"
          disabled={pending || selected === 0 || !choice}
          className={`inline-flex h-10 items-center rounded-full px-5 text-sm font-semibold text-white disabled:opacity-50 ${choice === "delete" ? "bg-destructive" : "bg-primary"}`}
        >
          {pending ? "Working" : selected === 0 ? "Apply" : `Apply to ${products}`}
        </button>
      </div>
      {choice === "delete" && (
        <p className="text-xs text-muted-foreground">
          {isAdmin ? "They leave the store and wait in the Recycle Bin, where you can restore them." : "They are hidden from the store until an admin approves or rejects the request."}
        </p>
      )}
      {/* Stays on screen (not a passing toast) so it is clear how many products changed. */}
      {state.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={`rounded-md p-3 text-sm font-medium ${state.ok ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive"}`}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
