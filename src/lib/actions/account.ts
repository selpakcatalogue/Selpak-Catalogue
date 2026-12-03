"use server";

import { refresh } from "next/cache";
import { authError, passwordMatchProblem, passwordProblem } from "@/lib/auth-messages";
import { currentPasswordProblem } from "@/lib/password-check";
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
  const { data: deleted, error } = await supabase.from("addresses").delete().eq("id", id).eq("user_id", userId).select("is_default").maybeSingle();
  if (error) return;
  if (deleted?.is_default) {
    const { data: replacement } = await supabase.from("addresses").select("id").eq("user_id", userId).order("id").limit(1).maybeSingle();
    if (replacement) await supabase.from("addresses").update({ is_default: true }).eq("user_id", userId).eq("id", replacement.id);
  }
  refresh();
}

export async function makeDefaultAddress(formData: FormData): Promise<void> {
  const userId = await getUserId();
  const id = Number(formData.get("id"));
  if (!userId || !Number.isInteger(id)) return;
  const supabase = await createClient();
  const { error: setError } = await supabase.from("addresses").update({ is_default: true }).eq("user_id", userId).eq("id", id);
  if (setError) return;
  await supabase.from("addresses").update({ is_default: false }).eq("user_id", userId).neq("id", id);
  refresh();
}

/** How long after opening a "forgot password" email link a new password can be set without the old one. */
const RECOVERY_WINDOW_SECONDS = 15 * 60;

/** True when this session was opened from a password-reset email link a few minutes ago. */
export async function isRecentRecovery(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const amr = data?.claims?.amr;
  if (!Array.isArray(amr)) return false;
  const now = Math.floor(Date.now() / 1000);
  return amr.some((entry) => typeof entry === "object" && entry.method === "recovery" && now - entry.timestamp < RECOVERY_WINDOW_SECONDS);
}

/**
 * Change the signed-in person's password. The current password is asked for (and checked with a
 * separate sign-in that does not touch this session), except right after a password-reset email link.
 */
export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email : null;
  if (!data?.claims?.sub || !email) return SIGNED_OUT;

  const current = String(formData.get("current_password") ?? "");
  const password = String(formData.get("new_password") ?? "");
  const again = String(formData.get("confirm_password") ?? "");
  const errors: Record<string, string> = {};
  const recovery = await isRecentRecovery();
  if (!recovery && !current) errors.current_password = "Enter your current password.";
  const passwordWrong = passwordProblem(password, "Enter your new password.");
  if (passwordWrong) errors.new_password = passwordWrong;
  else {
    const mismatch = passwordMatchProblem(password, again);
    if (mismatch) errors.confirm_password = mismatch;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  if (!recovery) {
    // Wrong answers are counted: after five, the next tries have to wait.
    const problem = await currentPasswordProblem(supabase, email, current, "That is not your current password.");
    if (problem) return { ok: false, errors: { current_password: problem } };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    // A password the server refuses can be too weak, the same as the old one, or too long.
    // Each one gets its own words instead of one message for all of them.
    const { message, field } = authError(error.message, "password");
    if (field === "password") return { ok: false, errors: { new_password: message } };
    return { ok: false, message };
  }
  refresh();
  return { ok: true, message: "Password changed. Use the new password next time you sign in." };
}

/** Mark one notification (id) or all of them as read. Only the person's own notes can change (database rule). */
export async function markNotificationsRead(formData: FormData): Promise<void> {
  const userId = await getUserId();
  if (!userId) return;
  const supabase = await createClient();
  const id = Number(formData.get("id"));
  let request = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  if (Number.isInteger(id) && id > 0) request = request.eq("id", id);
  await request;
  refresh();
}
