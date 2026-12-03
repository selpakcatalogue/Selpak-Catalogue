"use client";

import { useActionState, useState } from "react";
import { saveCategory } from "@/lib/actions/admin";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import type { FormState } from "@/lib/validation";
import { DeletionControl } from "./deletion";
import { PhotoPicker } from "./photo-picker";
import { Field, FormMessage, SubmitButton, Toggle, inputClass } from "./ui";

export interface CategoryValues {
  id?: number;
  name: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  parent_id: number | null;
}

const initial: FormState = { ok: false };

export function CategoryForm({
  category,
  mainCategories,
  hasSubcategories = false,
  isAdmin = false,
  pendingSince = null,
}: {
  category: CategoryValues;
  /** Main categories this one can be placed under. */
  mainCategories: { id: number; name: string }[];
  /** A category with its own subcategories has to stay a main category. */
  hasSubcategories?: boolean;
  isAdmin?: boolean;
  pendingSince?: string | null;
}) {
  const [state, action, pending] = useActionState(saveCategory, initial);
  const suffix = category.id ? `-${category.id}` : "-new";
  const parentId = `field-parent${suffix}`;
  const parentChoices = mainCategories.filter((c) => c.id !== category.id);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(false);

  // After a save that worked, the photo picker starts empty again (the photo is stored now).
  const [seen, setSeen] = useState(state);
  const [round, setRound] = useState(0);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) setRound(round + 1);
  }

  // The photo is prepared in the browser and joins the form only when it is saved.
  const save = (formData: FormData) => {
    if (photo) formData.append("image", photo);
    action(formData);
  };

  return (
    <div className="space-y-3">
      <form action={save} onSubmit={keepValuesSubmit(save)} noValidate className="grid gap-4 sm:grid-cols-2">
        {category.id && <input type="hidden" name="id" value={category.id} />}
        <Field name="name" label="Category name" state={state} id={`field-name${suffix}`} defaultValue={category.name} required maxLength={60} placeholder="Cleaning supplies" />
        <Field
          name="parent_id"
          label="Place under"
          state={state}
          id={parentId}
          hint={hasSubcategories ? "This category has its own subcategories, so it stays a main category." : "Choose a main category to make this a subcategory of it."}
        >
          <select
            id={parentId}
            name="parent_id"
            defaultValue={category.parent_id ?? ""}
            disabled={hasSubcategories}
            className={inputClass}
            aria-describedby={`${parentId}-hint`}
            aria-invalid={state.errors?.parent_id ? true : undefined}
          >
            <option value="">Nothing (main category)</option>
            {parentChoices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field name="sort_order" label="Position in menu" state={state} id={`field-sort${suffix}`} type="number" min={0} max={9999} defaultValue={category.sort_order} hint="Smaller numbers come first." />
        <Field name="description" label="Short description" state={state} id={`field-description${suffix}`} defaultValue={category.description} maxLength={160} className="sm:col-span-2" hint="Optional. One line shown under the name." />
        <div className="sm:col-span-2">
          <PhotoPicker
            key={round}
            id={`field-image${suffix}`}
            label={category.id ? "Replace photo" : "Photo"}
            multiple={false}
            maxFiles={1}
            onChange={(files, busy) => {
              setPhoto(files[0] ?? null);
              setPreparing(busy);
            }}
            hint="Optional. PNG, JPG or WebP, up to 15 MB. The photo is cropped and made small before it is saved."
          />
        </div>
        <div className="sm:col-span-2">
          <Toggle name="is_active" label="Show in the store" hint="Switch off to hide the category and its menu link." defaultChecked={category.is_active} />
        </div>
        <div className="space-y-3 sm:col-span-2">
          <FormMessage state={state} />
          <SubmitButton pending={pending} disabled={preparing}>{preparing ? "Preparing photo" : category.id ? "Save category" : "Add category"}</SubmitButton>
        </div>
      </form>

      {category.id && <DeletionControl entity="category" id={category.id} label={category.name} isAdmin={isAdmin} pendingSince={pendingSince} />}
    </div>
  );
}
