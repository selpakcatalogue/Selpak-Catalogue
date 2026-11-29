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
  const email = typeof claims?.claims?.email === "string" ? claims.claims.email : null;
  if (!userId) return { supabase, userId: null, email: null, role: null as AppRole | null };
  const { data: role } = await supabase.rpc("my_role");
  return { supabase, userId, email, role: (role ?? null) as AppRole | null };
}

/** For pages: sends anyone who is not staff to the admin sign-in page. */
export async function requireStaffPage(adminOnly = false) {
  const staff = await getStaff();
  if (!staff.userId) redirect("/admin/login?next=/admin/dashboard");
  if (!staff.role) redirect("/admin/login?denied=1");
  if (adminOnly && staff.role !== "admin") redirect("/admin/dashboard?admin-only=1");
  return { supabase: staff.supabase, userId: staff.userId, email: staff.email, role: staff.role };
}

/** Records an admin action in the activity log. Never stops the action itself if logging fails. */
export async function logAction(
  supabase: Awaited<ReturnType<typeof createClient>>,
  action: string,
  entity: string,
  entityId: string | number | null,
  summary: string,
) {
  try {
    await supabase.rpc("log_admin_action", { p_action: action, p_entity: entity, p_entity_id: entityId === null ? "" : String(entityId), p_summary: summary.slice(0, 500) });
  } catch {
    // The log is a record, not a gate.
  }
}

export const NOT_ALLOWED = { ok: false, message: "You do not have permission to do this." } as const;
