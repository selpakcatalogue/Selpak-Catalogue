"use client";

import { useActionState, useState } from "react";
import { deleteCollection, saveCollection } from "@/lib/actions/admin";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import type { FormState } from "@/lib/validation";
import { ConfirmSubmit, Field, FormMessage, inputClass, SubmitButton, Toggle } from "./ui";

export interface CollectionValues {
  id?: number;
  title: string;
  sort_order: number;
  show_on_home: boolean;
  is_active: boolean;
  productIds: number[];
}

const initial: FormState = { ok: false };

export function CollectionForm({
  collection,
  products,
}: {
  collection: CollectionValues;
  products: { id: number; label: string }[];
}) {
  const [state, action, pending] = useActionState(saveCollection, initial);
  const [filter, setFilter] = useState("");
  const suffix = collection.id ? `-${collection.id}` : "-new";
  const needle = filter.trim().toLowerCase();

  return (
    <div className="space-y-3">
      <form action={action} onSubmit={keepValuesSubmit(action)} noValidate className="grid gap-4 sm:grid-cols-2">
        {collection.id && <input type="hidden" name="id" value={collection.id} />}
        <Field name="title" label="Shelf title" state={state} id={`field-title${suffix}`} defaultValue={collection.title} required maxLength={60} placeholder="Popular right now" />
        <Field name="sort_order" label="Position on home page" state={state} id={`field-sort${suffix}`} type="number" min={0} max={9999} defaultValue={collection.sort_order} hint="Smaller numbers come first." />

        <fieldset className="sm:col-span-2">
          <legend className="mb-1 text-sm font-semibold">Products on this shelf</legend>
          <label htmlFor={`product-filter${suffix}`} className="sr-only">
            Find a product
          </label>
          <input id={`product-filter${suffix}`} type="search" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Find a product" className={`${inputClass} mb-2 max-w-sm`} />
          <div className="grid max-h-64 gap-x-4 gap-y-1.5 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
            {products.map((product) => (
              <label key={product.id} className={`flex items-center gap-2 text-sm ${needle && !product.label.toLowerCase().includes(needle) ? "hidden" : ""}`}>
                <input type="checkbox" name="product_ids" value={product.id} defaultChecked={collection.productIds.includes(product.id)} className="size-4 accent-primary" />
                {product.label}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">The home page shows the first 8. Up to 24 can be saved.</p>
        </fieldset>

        <div className="space-y-3 sm:col-span-2">
          <Toggle name="show_on_home" label="Show on the home page" defaultChecked={collection.show_on_home} />
          <Toggle name="is_active" label="Active" hint="Switch off to keep the shelf for later without showing it." defaultChecked={collection.is_active} />
        </div>
        <div className="space-y-3 sm:col-span-2">
          <FormMessage state={state} />
          <SubmitButton pending={pending}>{collection.id ? "Save shelf" : "Add shelf"}</SubmitButton>
        </div>
      </form>

      {collection.id && (
        <form action={deleteCollection}>
          <input type="hidden" name="id" value={collection.id} />
          <ConfirmSubmit label="Delete shelf" question="Delete this shelf? The products stay in the store." confirmLabel="Yes, delete it" />
        </form>
      )}
    </div>
  );
}
