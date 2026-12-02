"use server";

import { refresh, updateTag } from "next/cache";
import { getStaff, logAction, NOT_ALLOWED } from "@/lib/admin";
import { CATALOG_TAG } from "@/lib/catalog";
import { deliveryAreaSchema, deliverySettingsSchema, fieldErrors, formToObject, type FormState } from "@/lib/validation";

/** Where the store delivers when no rule below says otherwise, and the usual number of days. */
export async function saveDeliverySettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (role !== "admin") return NOT_ALLOWED;

  const parsed = deliverySettingsSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Check the fields marked below.", errors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { error } = await supabase
    .from("store_settings")
    .update({ delivery_mode: v.delivery_mode, delivery_days_min: v.delivery_days_min, delivery_days_max: v.delivery_days_max })
    .eq("id", true);
  if (error) return { ok: false, message: "Could not save the delivery settings. Try again." };
  updateTag(CATALOG_TAG);
  refresh();
  await logAction(supabase, "updated", "settings", null, v.delivery_mode === "listed" ? "delivery: only listed PIN codes" : "delivery: everywhere");
  return { ok: true, message: "Delivery settings saved." };
}

/** Adds a rule for one PIN code, or for every PIN code that starts with the same digits. Saving the same digits again replaces the rule. */
export async function saveDeliveryArea(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (role !== "admin") return NOT_ALLOWED;

  const parsed = deliveryAreaSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Check the fields marked below.", errors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const serviceable = v.is_serviceable === "yes";
  const { error } = await supabase.from("delivery_areas").upsert(
    {
      prefix: v.prefix,
      label: v.label || null,
      is_serviceable: serviceable,
      days_min: serviceable ? (v.days_min ?? null) : null,
      days_max: serviceable ? (v.days_max ?? null) : null,
    },
    { onConflict: "prefix" },
  );
  if (error) return { ok: false, message: "Could not save this rule. Try again." };
  refresh();
  await logAction(supabase, "saved", "delivery area", null, `${v.prefix}: ${serviceable ? "deliver" : "do not deliver"}`);
  return { ok: true, message: `Rule for ${v.prefix} saved.` };
}

export async function deleteDeliveryArea(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("id"));
  if (role !== "admin" || !Number.isInteger(id)) return;
  const { data: area } = await supabase.from("delivery_areas").delete().eq("id", id).select("prefix").maybeSingle();
  if (!area) return;
  await logAction(supabase, "deleted", "delivery area", id, area.prefix);
  refresh();
}
