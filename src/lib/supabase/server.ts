import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { SITE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "./database.types";

const SECURE_COOKIES = SITE_URL.startsWith("https://") || process.env.VERCEL === "1";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * It carries the signed-in user's session, so RLS decides what they may see.
 * Create a new one for every request.
 */
export async function createClient() {
  // Everything that uses this client depends on the visitor's request, never on a prerender.
  await connection();
  const cookieStore = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, {
              ...options,
              sameSite: options?.sameSite ?? "lax",
              secure: options?.secure ?? SECURE_COOKIES,
            }),
          );
        } catch {
          // Server Components cannot write cookies. The proxy refreshes the session instead.
        }
      },
    },
  });
}

/** The verified signed-in user id, or null. Uses getClaims(), never the unverified session. */
export async function getUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}
