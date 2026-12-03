import { attemptFailed, attemptStatus, attemptSucceeded, lockText, withTriesLeft } from "@/lib/attempt-limits";
import { isWrongSignIn } from "@/lib/auth-messages";
import { createPublicClient } from "@/lib/supabase/public";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Server answers cannot count down, so they name the time of day in the store's own time zone. */
const STORE_TIME_ZONE = "Asia/Kolkata";

/**
 * Checks the signed-in person's password again (before changing it, or before deleting for good).
 *
 * The check is a separate throw-away sign-in, so the person's own session is not touched.
 * Wrong answers are counted for the account: after five, the next tries have to wait.
 *
 * Returns null when the password is right, or the words to show when it is not.
 */
export async function currentPasswordProblem(supabase: Supabase, email: string, password: string, wrongText: string): Promise<string | null> {
  const gate = await attemptStatus(supabase, "current_password");
  if (!gate.allowed) return lockText(gate.waitMs, Date.now(), "tries", STORE_TIME_ZONE);

  const checker = createPublicClient();
  const { error } = await checker.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === 429 || error.message.toLowerCase().includes("rate")) return "Too many tries. Wait a minute and try again.";
    // Only a refused password counts as a wrong try; a lost connection does not.
    if (!isWrongSignIn(error.message)) return wrongText;
    const after = await attemptFailed(supabase, "current_password");
    return after.waitMs > 0 ? lockText(after.waitMs, Date.now(), "tries", STORE_TIME_ZONE) : withTriesLeft(wrongText, after.left);
  }
  await checker.auth.signOut({ scope: "local" });
  await attemptSucceeded(supabase, ["current_password"]);
  return null;
}
