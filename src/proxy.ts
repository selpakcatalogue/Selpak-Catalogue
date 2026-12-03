import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Keep /admin/* protected even if someone requests /admin/x.png; skip public static assets elsewhere.
  matcher: ["/admin/:path*", "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|seed/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
