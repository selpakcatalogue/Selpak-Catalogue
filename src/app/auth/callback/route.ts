import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth-messages";
import { createClient } from "@/lib/supabase/server";

/** Landing point for email confirmation and OAuth sign-in: swaps the one-time code for a session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const oauthError = searchParams.get("error");
  if (oauthError) {
    const reason = oauthError === "access_denied" ? "oauth_cancelled" : "oauth";
    return NextResponse.redirect(`${origin}/login?error=${reason}`);
  }

  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  return NextResponse.redirect(`${origin}/login?error=link`);
}
