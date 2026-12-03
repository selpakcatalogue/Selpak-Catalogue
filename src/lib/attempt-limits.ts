import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Wrong-try limits for passwords and emailed codes.
 *
 * Five wrong tries, then a wait that grows: 15 minutes, 1 hour, then 7 hours. The count lives in the
 * database (supabase/migrations/0015_attempt_limits.sql), so closing the page or opening another
 * browser does not start it again. A right answer, or a quiet day, does.
 *
 * Every call here "fails open": if the database cannot answer, the form works as it did before
 * the limits existed. A counting problem must never be the reason somebody cannot sign in.
 */

/** What is being counted. The database knows the same four names. */
export type AttemptKind = "password" | "reset_code" | "reset_send" | "current_password";

/** Wrong tries allowed before a wait. */
export const MAX_TRIES = 5;

/**
 * Signing in with the password proves the account is theirs, so every count for it starts again:
 * wrong passwords, wrong reset codes, reset emails and wrong "current password" answers.
 */
export const CLEARED_BY_SIGN_IN: AttemptKind[] = ["password", "reset_code", "reset_send", "current_password"];

export interface AttemptState {
  /** False when the wait was already running before this try: the try must not go ahead. */
  allowed: boolean;
  /** How long to wait from now, in milliseconds. 0 when there is no wait. */
  waitMs: number;
  /** Tries left before the next wait, or null when not known. */
  left: number | null;
}

/** No limit in force. Also the answer when the database could not be asked. */
export const OPEN_STATE: AttemptState = { allowed: true, waitMs: 0, left: null };

/** Turns the database's answer into an AttemptState. Anything unexpected reads as "no limit". */
export function readAttemptState(data: unknown): AttemptState {
  if (typeof data !== "object" || data === null) return OPEN_STATE;
  const row = data as Record<string, unknown>;
  const seconds = typeof row.wait_seconds === "number" && Number.isFinite(row.wait_seconds) ? Math.max(0, row.wait_seconds) : 0;
  const left = typeof row.left === "number" && Number.isFinite(row.left) ? Math.max(0, Math.min(MAX_TRIES, Math.trunc(row.left))) : null;
  return { allowed: row.allowed !== false || seconds === 0, waitMs: seconds * 1000, left };
}

type Client = SupabaseClient<Database>;
type Answer = PromiseLike<{ data: unknown; error: unknown }>;

async function ask(run: () => Answer): Promise<AttemptState> {
  try {
    const { data, error } = await run();
    return error ? OPEN_STATE : readAttemptState(data);
  } catch {
    return OPEN_STATE;
  }
}

/** Is this person waiting, and how many tries do they have? Changes nothing. */
export function attemptStatus(supabase: Client, kind: AttemptKind, email?: string): Promise<AttemptState> {
  return ask(() => supabase.rpc("attempt_status", { p_kind: kind, p_email: email }));
}

/** Count one wrong try (or one reset email) and say what that leads to. */
export function attemptFailed(supabase: Client, kind: AttemptKind, email?: string): Promise<AttemptState> {
  return ask(() => supabase.rpc("attempt_failed", { p_kind: kind, p_email: email }));
}

/** The signed-in person got it right: their own counts start again. */
export async function attemptSucceeded(supabase: Client, kinds: AttemptKind[]): Promise<void> {
  try {
    await supabase.rpc("attempt_succeeded", { p_kinds: kinds });
  } catch {
    // Not being able to clear a count is harmless: it also clears itself after a quiet day.
  }
}

/** "6 h 59 min", "14 min 32 sec", "45 sec": how long is left, for a countdown. */
export function waitText(ms: number): string {
  const total = Math.max(1, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
  if (minutes > 0) return seconds > 0 ? `${minutes} min ${seconds} sec` : `${minutes} min`;
  return `${seconds} sec`;
}

/** "3:45 pm": the time of day the wait ends. Without a time zone, the reader's own clock is used. */
export function clockText(at: number, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone }).format(new Date(at));
}

/** What the wait is for: wrong tries, or too many reset emails. */
export type LockReason = "tries" | "codes";

const LOCK_OPENING: Record<LockReason, string> = {
  tries: "Too many wrong tries.",
  codes: "Too many codes asked for.",
};

/** The first sentence of the wait message. */
export function lockOpening(reason: LockReason): string {
  return LOCK_OPENING[reason];
}

/** The whole wait message in one line, for places that cannot show a countdown (server answers). */
export function lockText(waitMs: number, now: number, reason: LockReason = "tries", timeZone?: string): string {
  return `${LOCK_OPENING[reason]} Try again in ${waitText(waitMs)} (at ${clockText(now + waitMs, timeZone)}).`;
}

/** "2 tries left." after a wrong try, or null when there is nothing useful to say. */
export function triesLeftText(left: number | null): string | null {
  if (left === null || left <= 0 || left >= MAX_TRIES) return null;
  return left === 1 ? "1 try left, then you will have to wait." : `${left} tries left.`;
}

/** A message with the tries-left note added, when there is one. */
export function withTriesLeft(message: string, left: number | null): string {
  const note = triesLeftText(left);
  return note ? `${message} ${note}` : message;
}
