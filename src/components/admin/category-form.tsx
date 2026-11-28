"use client";

import { useActionState } from "react";
import { deleteCategory, saveCategory } from "@/lib/actions/admin";
import type { FormState } from "@/lib/validation";
import { ConfirmSubmit, Field, FormMessage, SubmitButton, Toggle } from "./ui";

export interface CategoryValues {
  id?: number;
  name: string;
  description: string;
  sort_order: number;
  is_active: boolean;
}

const initial: FormState = { ok: false };

export function CategoryForm({ category }: { category: CategoryValues }) {
  const [state, action] = useActionState(saveCategory, initial);
  const [deleteState, deleteAction] = useActionState(deleteCategory, initial);
  const suffix = category.id ? `-${category.id}` : "-new";

  return (
    <div className="space-y-3">
      <form action={action} noValidate className="grid gap-4 sm:grid-cols-2">
        {category.id && <input type="hidden" name="id" value={category.id} />}
        <Field name="name" label="Category name" state={state} id={`field-name${suffix}`} defaultValue={category.name} required maxLength={60} placeholder="Cleaning supplies" />
        <Field name="sort_order" label="Position in menu" state={state} id={`field-sort${suffix}`} type="number" min={0} max={9999} defaultValue={category.sort_order} hint="Smaller numbers come first." />
        <Field name="description" label="Short description" state={state} id={`field-description${suffix}`} defaultValue={category.description} maxLength={160} className="sm:col-span-2" hint="Optional. One line shown under the name." />
        <Field name="image" label={category.id ? "Replace photo" : "Photo"} state={state} id={`field-image${suffix}`} type="file" accept="image/png,image/jpeg,image/webp" className="sm:col-span-2" hint="Optional. PNG, JPG or WebP, up to 3 MB." />
        <div className="sm:col-span-2">
          <Toggle name="is_active" label="Show in the store" hint="Switch off to hide the category and its menu link." defaultChecked={category.is_active} />
        </div>
        <div className="space-y-3 sm:col-span-2">
          <FormMessage state={state} />
          <SubmitButton>{category.id ? "Save category" : "Add category"}</SubmitButton>
        </div>
      </form>

      {category.id && (
        <form action={deleteAction} className="space-y-2">
          <input type="hidden" name="id" value={category.id} />
          <ConfirmSubmit label="Delete category" question="Delete this category?" confirmLabel="Yes, delete it" />
          <FormMessage state={deleteState} />
        </form>
      )}
    </div>
  );
}
