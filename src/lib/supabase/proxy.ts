import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";

/** Pages that need a signed-in user. Roles are checked again on the server and in the database. */
const PROTECTED = ["/account", "/checkout", "/admin", "/order"];

/** Refreshes the Supabase session cookie and keeps signed-out visitors off protected pages. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Do not run code between createServerClient and getClaims: it can sign users out at random.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  const isAdminLogin = pathname === "/admin/login";
  const needsLogin = !isAdminLogin && PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (needsLogin && !signedIn) {
    const url = request.nextUrl.clone();
    // The admin panel has its own sign-in page, separate from the shop's.
    url.pathname = pathname === "/admin" || pathname.startsWith("/admin/") ? "/admin/login" : "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}
