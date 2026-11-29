"use server";

import { createClient } from "@/lib/supabase/server";
import { contactSchema, fieldErrors, formToObject, type FormState } from "@/lib/validation";

/** Saves a message from the Contact page. Staff read it in Admin → Messages. */
export async function sendMessage(_prev: FormState, formData: FormData): Promise<FormState> {
  // Hidden field that people never see or fill. Scripts that fill every field are quietly ignored.
  if (String(formData.get("website") ?? "") !== "") return { ok: true, message: "Thank you. We will call you back soon." };

  const parsed = contactSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.from("contact_messages").insert(parsed.data);
  if (error) return { ok: false, message: "Could not send your message. Check your connection and try again." };
  return { ok: true, message: "Thank you. We will call you back soon." };
}
