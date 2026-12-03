import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_HOST, SITE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";

const SECURE_COOKIES = SITE_URL.startsWith("https://") || process.env.VERCEL === "1";

/** Pages that need a signed-in user. Roles are checked again on the server and in the database. */
const PROTECTED = ["/account", "/checkout", "/admin", "/order"];

const isAdminPath = (pathname: string) => pathname === "/admin" || pathname.startsWith("/admin/");

/** Answers with the ordinary "page not found" page, exactly as for an address that never existed. */
function notFound(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/404";
  url.search = "";
  return NextResponse.rewrite(url, { status: 404 });
}

/**
 * Keeps the admin panel and the store apart when ADMIN_HOST is set:
 * the store's address has no admin panel at all, and the admin address has nothing else.
 * Returns a response to send instead, or null to carry on.
 */
function separateAdmin(request: NextRequest): NextResponse | null {
  if (!ADMIN_HOST) return null;
  const host = (request.headers.get("host") ?? "").toLowerCase();
  const { pathname } = request.nextUrl;

  if (host !== ADMIN_HOST) {
    // The store: /admin does not exist here.
    return isAdminPath(pathname) ? notFound(request) : null;
  }

  // The admin address: only the admin panel. Its home page is the dashboard.
  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/dashboard";
    return NextResponse.redirect(url);
  }
  return isAdminPath(pathname) ? null : notFound(request);
}

/** Refreshes the Supabase session cookie and keeps signed-out visitors off protected pages. */
export async function updateSession(request: NextRequest) {
  const separated = separateAdmin(request);
  if (separated) return separated;

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, {
            ...options,
            sameSite: options?.sameSite ?? "lax",
            secure: options?.secure ?? SECURE_COOKIES,
          }),
        );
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
    url.pathname = isAdminPath(pathname) ? "/admin/login" : "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  // Search engines must never list the admin panel.
  if (isAdminPath(pathname)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
