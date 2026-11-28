import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/types";

/**
 * Who is calling, and are they staff? Used by every admin page and admin action.
 * This is the second of three checks: the proxy asks for a signed-in user,
 * this asks for a role, and the database policies enforce the same rule again.
 */
export async function getStaff() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub ?? null;
  if (!userId) return { supabase, userId: null, role: null as AppRole | null };
  const { data: role } = await supabase.rpc("my_role");
  return { supabase, userId, role: (role ?? null) as AppRole | null };
}

/** For pages: sends anyone who is not staff away. */
export async function requireStaffPage(adminOnly = false) {
  const staff = await getStaff();
  if (!staff.userId) redirect("/login?next=/admin");
  if (!staff.role || (adminOnly && staff.role !== "admin")) redirect("/account");
  return { supabase: staff.supabase, userId: staff.userId, role: staff.role };
}

export const NOT_ALLOWED = { ok: false, message: "You do not have permission to do this." } as const;
