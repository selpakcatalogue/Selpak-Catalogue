/**
 * The words the sign-in, sign-up and password forms show.
 *
 * Every kind of problem gets its own message. A shopper who typed a wrong address, a shopper
 * whose password was refused and a shopper whose password was too weak are three different
 * problems, so one shared message always names the wrong one.
 */

/** The shortest password the store accepts. */
export const PASSWORD_MIN_LENGTH = 8;

/** The longest password the store accepts (only the first 72 characters are ever used). */
export const PASSWORD_MAX_LENGTH = 72;

/** The rule shown under a new-password box. */
export const PASSWORD_RULE_HINT = `At least ${PASSWORD_MIN_LENGTH} characters.`;

/** Which input a problem belongs to, or null when it is about the form as a whole. */
export type AuthField = "email" | "password" | "name" | null;

/** Which form the message is for, so the same failure can be worded for each one. */
export type AuthContext = "login" | "register" | "password" | "reset" | "admin";

export interface AuthMessage {
  /** The words to show. */
  message: string;
  /** Which input the problem belongs to. */
  field: AuthField;
}

/** True when the text looks like an email address the store can send to. */
export function isEmailAddress(value: string): boolean {
  const email = value.trim();
  if (!email || /\s/.test(email)) return false;
  const at = email.indexOf("@");
  if (at <= 0 || at !== email.lastIndexOf("@")) return false;
  const domain = email.slice(at + 1);
  const dot = domain.indexOf(".");
  return dot > 0 && dot < domain.length - 1 && !domain.endsWith(".");
}

/** Why the email cannot be used, or null when it is fine. */
export function emailProblem(value: string): string | null {
  const email = value.trim();
  if (!email) return "Enter your email address.";
  if (!isEmailAddress(email)) return "Enter a valid email address.";
  return null;
}

/**
 * Why the password does not meet the store's rule, or null when it is fine.
 * The number in the message is always the store's own rule, never the one the server quotes.
 */
export function passwordProblem(value: string, empty = "Enter your password."): string | null {
  if (!value) return empty;
  if (value.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (value.length > PASSWORD_MAX_LENGTH) return `Use at most ${PASSWORD_MAX_LENGTH} characters.`;
  return null;
}

/** Why the two typed passwords are not the same, or null when they are. */
export function passwordMatchProblem(password: string, again: string): string | null {
  return password === again ? null : "The two passwords do not match.";
}

/** What to say when the server refuses for a reason we do not know. */
const FALLBACK: Record<AuthContext, string> = {
  login: "Something went wrong. Check your connection and try again.",
  register: "Something went wrong. Check your connection and try again.",
  password: "Could not change the password. Sign out, sign in again and retry.",
  reset: "Could not save the new password. Try again.",
  admin: "Could not sign in. Check your connection and try again.",
};

/** What to say when the server mentions the password but not what is wrong with it. */
const PASSWORD_FALLBACK: Record<AuthContext, string> = {
  login: "Email or password is not correct.",
  register: "We could not accept that password. Choose another one.",
  password: "Could not change the password. Sign out, sign in again and retry.",
  reset: "Could not save the new password. Try again.",
  admin: "Email or password is not correct.",
};

/**
 * True when the server refused the sign-in because the email or password was wrong.
 * Only these refusals count as a wrong try; a lost connection or a busy server does not.
 */
export function isWrongSignIn(raw: string): boolean {
  const m = raw.toLowerCase();
  return m.includes("invalid login") || m.includes("invalid email or password") || m.includes("invalid credentials") || m.includes("email or password");
}

/**
 * Turns an error from the sign-in server into words a shopper can act on.
 *
 * The order matters: the most specific check comes first, so a wrong email that also mentions
 * the password is still reported as a wrong sign-in and not as a password rule.
 */
export function authError(raw: string, context: AuthContext): AuthMessage {
  const m = raw.toLowerCase();

  // The shopper has to wait before trying again. Nothing else is wrong.
  if (m.includes("rate limit") || m.includes("too many")) {
    return { message: "Too many tries. Wait a minute and try again.", field: null };
  }

  // The account is already there: signing in is what they need, not signing up.
  if (m.includes("already registered") || m.includes("already been registered") || m.includes("already exists")) {
    return { message: "An account with this email already exists. Sign in instead.", field: "email" };
  }

  // The address has to be confirmed before the account can be used.
  if (m.includes("not confirmed")) {
    return { message: "Confirm your email first. Open the link we sent to your inbox.", field: null };
  }

  // New accounts are closed for the moment.
  if (m.includes("signup is disabled") || m.includes("signups not allowed") || m.includes("registration is disabled")) {
    return { message: "Creating an account is closed right now. Please contact us.", field: null };
  }

  // The sign-in itself failed. This comes before the email checks, because "Invalid email or
  // password" is about the sign-in, not about a malformed address.
  if (isWrongSignIn(raw)) {
    return { message: "Email or password is not correct.", field: null };
  }

  // The address cannot be used at all.
  if (m.includes("email not allowed") || m.includes("email address not allowed")) {
    return { message: "We cannot use that email address. Use another one.", field: "email" };
  }

  // The address is not an address.
  if (m.includes("unable to validate email") || m.includes("invalid email") || m.includes("email is invalid") || (m.includes("email") && m.includes("invalid format"))) {
    return { message: "Enter a valid email address.", field: "email" };
  }

  // The password is one the server knows is weak, or one that has been stolen before.
  if (m.includes("compromised") || m.includes("pwned") || m.includes("leaked") || m.includes("weak") || m.includes("too easy to guess") || m.includes("too common") || m.includes("known")) {
    return { message: "This password is too easy to guess. Choose another.", field: "password" };
  }

  // The password is the one they already have.
  if (m.includes("should be different") || m.includes("same as") || m.includes("reuse")) {
    return { message: "Choose a password different from your current one.", field: "password" };
  }

  // Too long or too short. The store's own rule decides the number, not the server's.
  if (m.includes("at most") || m.includes("too long")) {
    return { message: `Use at most ${PASSWORD_MAX_LENGTH} characters.`, field: "password" };
  }
  if (m.includes("at least") || m.includes("too short")) {
    return { message: `Use at least ${PASSWORD_MIN_LENGTH} characters.`, field: "password" };
  }

  // The server mentioned the password but not what is wrong with it.
  if (m.includes("password")) {
    const formLevel = context === "login" || context === "admin";
    return { message: PASSWORD_FALLBACK[context], field: formLevel ? null : "password" };
  }

  return { message: FALLBACK[context], field: null };
}

/**
 * What to say when the emailed reset code is refused.
 *
 * The server answers a wrong code and an old code with the same words ("Token has expired or is
 * invalid"), so the form cannot know which one happened. Saying "expired" to a shopper who only
 * mistyped the code is wrong, so the message names both and what to do about each.
 */
/** True when the server refused the emailed code itself (wrong or too old), not for being busy. */
export function isWrongCode(raw: string): boolean {
  const m = raw.toLowerCase();
  if (m.includes("rate limit") || m.includes("too many")) return false;
  return m.includes("expired") || m.includes("invalid");
}

export function resetCodeError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes("rate limit") || m.includes("too many")) return "Too many tries. Wait a minute and try again.";
  return "That code is not right, or it is too old. Check the email and type it again, or send a new code below.";
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Only allows moving to a path on this site after sign-in.
 * Rejects protocol-relative URLs (//example.com), backslashes, and control characters
 * such as /%09/example.com that browsers strip into //example.com.
 */
export function safeNext(value: string | null | undefined, fallback = "/account"): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\") || CONTROL_CHARS.test(trimmed)) {
    return fallback;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return fallback;
  }
  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.includes("\\") || CONTROL_CHARS.test(decoded)) {
    return fallback;
  }
  try {
    const base = "https://store.local";
    const parsed = new URL(trimmed, base);
    const parsedDecoded = new URL(decoded, base);
    if (parsed.origin !== base || parsedDecoded.origin !== base) return fallback;
    if (!parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
