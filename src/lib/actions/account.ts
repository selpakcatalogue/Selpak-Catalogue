"use server";

import { refresh } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";
import { addressSchema, fieldErrors, formToObject, profileSchema, type FormState } from "@/lib/validation";

const SIGNED_OUT: FormState = { ok: false, message: "Your session ended. Sign in again." };

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const userId = await getUserId();
  if (!userId) return SIGNED_OUT;

  const parsed = profileSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.full_name, phone: parsed.data.phone || null })
    .eq("id", userId);
  if (error) return { ok: false, message: "Could not save your profile. Try again." };
  refresh();
  return { ok: true, message: "Profile saved." };
}

export async function saveAddress(_prev: FormState, formData: FormData): Promise<FormState> {
  const userId = await getUserId();
  if (!userId) return SIGNED_OUT;

  const parsed = addressSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const id = Number(formData.get("id"));
  const values = { ...parsed.data, line2: parsed.data.line2 || null };

  if (Number.isInteger(id) && id > 0) {
    const { error } = await supabase.from("addresses").update(values).eq("id", id).eq("user_id", userId);
    if (error) return { ok: false, message: "Could not save the address. Try again." };
  } else {
    const { count } = await supabase.from("addresses").select("id", { count: "exact", head: true });
    if ((count ?? 0) >= 10) return { ok: false, message: "You can keep up to 10 addresses. Delete one first." };
    const { error } = await supabase.from("addresses").insert({ ...values, user_id: userId, is_default: (count ?? 0) === 0 });
    if (error) return { ok: false, message: "Could not save the address. Try again." };
  }
  refresh();
  return { ok: true, message: "Address saved." };
}

export async function deleteAddress(formData: FormData): Promise<void> {
  const userId = await getUserId();
  const id = Number(formData.get("id"));
  if (!userId || !Number.isInteger(id)) return;
  const supabase = await createClient();
  await supabase.from("addresses").delete().eq("id", id).eq("user_id", userId);
  refresh();
}

export async function makeDefaultAddress(formData: FormData): Promise<void> {
  const userId = await getUserId();
  const id = Number(formData.get("id"));
  if (!userId || !Number.isInteger(id)) return;
  const supabase = await createClient();
  await supabase.from("addresses").update({ is_default: false }).eq("user_id", userId).neq("id", id);
  await supabase.from("addresses").update({ is_default: true }).eq("user_id", userId).eq("id", id);
  refresh();
}
