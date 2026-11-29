import { cacheLife } from "next/cache";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * Which sign-in methods the Supabase project has switched on. The login page uses this to show
 * the "Continue with Google" button only once Google sign-in is really enabled in the dashboard,
 * so there is never a button that leads to an error. Checked again every few minutes.
 */
export async function getSignInMethods(): Promise<{ google: boolean }> {
  "use cache";
  cacheLife("minutes");
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } });
    if (!response.ok) return { google: false };
    const settings = (await response.json()) as { external?: Record<string, boolean> };
    return { google: settings.external?.google === true };
  } catch {
    return { google: false };
  }
}
