import { describe, expect, it } from "vitest";
import {
  authError,
  emailProblem,
  isEmailAddress,
  isWrongCode,
  isWrongSignIn,
  passwordMatchProblem,
  passwordProblem,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RULE_HINT,
  resetCodeError,
  safeNext,
} from "./auth-messages";

describe("emailProblem", () => {
  it("says what is missing when the address is empty", () => {
    expect(emailProblem("")).toBe("Enter your email address.");
    expect(emailProblem("   ")).toBe("Enter your email address.");
  });

  it("says the address is the wrong shape when it is not an address", () => {
    for (const bad of ["abc", "abc@", "@abc.com", "a b@c.com", "a@b", "a@b.", "@", "not an email"]) {
      expect(emailProblem(bad), bad).toBe("Enter a valid email address.");
    }
  });

  it("accepts a normal address", () => {
    expect(emailProblem("shopper@example.com")).toBeNull();
    expect(emailProblem("  shopper@example.com  ")).toBeNull();
    expect(isEmailAddress("shopper@example.com")).toBe(true);
    expect(isEmailAddress("nope")).toBe(false);
  });
});

describe("passwordProblem", () => {
  it("names the rule when the password is too short or too long", () => {
    expect(passwordProblem("short")).toBe(`Use at least ${PASSWORD_MIN_LENGTH} characters.`);
    expect(passwordProblem("a".repeat(PASSWORD_MAX_LENGTH + 1))).toBe(`Use at most ${PASSWORD_MAX_LENGTH} characters.`);
  });

  it("accepts a password on the limits", () => {
    expect(passwordProblem("a".repeat(PASSWORD_MIN_LENGTH))).toBeNull();
    expect(passwordProblem("a".repeat(PASSWORD_MAX_LENGTH))).toBeNull();
  });

  it("asks for a password when the box is empty", () => {
    expect(passwordProblem("")).toBe("Enter your password.");
    expect(passwordProblem("", "Enter your new password.")).toBe("Enter your new password.");
  });
});

describe("passwordMatchProblem", () => {
  it("says so only when the two are not the same", () => {
    expect(passwordMatchProblem("same-one", "same-one")).toBeNull();
    expect(passwordMatchProblem("same-one", "other-one")).toBe("The two passwords do not match.");
  });
});

describe("authError", () => {
  it("names the real problem instead of one message for everything", () => {
    // The bug this replaced: every error that mentioned a password said "use at least 8 characters".
    expect(authError("Password should be at least 6 characters.", "register").message).toBe("Use at least 8 characters.");
    expect(authError("Password has been compromised", "register").message).toBe("This password is too easy to guess. Choose another.");
    expect(authError("New password should be different from the old password.", "password").message).toBe("Choose a password different from your current one.");
    expect(authError("Invalid login credentials", "login").message).toBe("Email or password is not correct.");
    expect(authError("Unable to validate email address: invalid format", "register").message).toBe("Enter a valid email address.");
  });

  it("puts the message next to the input it belongs to", () => {
    expect(authError("User already registered", "register")).toEqual({
      message: "An account with this email already exists. Sign in instead.",
      field: "email",
    });
    expect(authError("Password has been compromised", "register")).toEqual({
      message: "This password is too easy to guess. Choose another.",
      field: "password",
    });
    expect(authError("Invalid login credentials", "login").field).toBeNull();
  });

  it("reads a wrong sign-in as a wrong sign-in, not as a malformed address", () => {
    expect(authError("Invalid email or password", "login").message).toBe("Email or password is not correct.");
    expect(authError("Invalid email or password", "login").field).toBeNull();
  });

  it("keeps the store's own length rule, whatever number the server quotes", () => {
    expect(authError("Password should be at least 6 characters.", "register").message).toBe("Use at least 8 characters.");
    expect(authError("Password is too long", "register").message).toBe("Use at most 72 characters.");
  });

  it("says the account exists, the email is unconfirmed, or the site is busy", () => {
    expect(authError("User already registered", "register").message).toBe("An account with this email already exists. Sign in instead.");
    expect(authError("Email not confirmed", "login").message).toBe("Confirm your email first. Open the link we sent to your inbox.");
    expect(authError("Email rate limit exceeded", "register").message).toBe("Too many tries. Wait a minute and try again.");
    expect(authError("Too many requests", "login").message).toBe("Too many tries. Wait a minute and try again.");
  });

  it("falls back to the words of the form it is on", () => {
    expect(authError("Auth session missing", "login").message).toBe("Something went wrong. Check your connection and try again.");
    expect(authError("Auth session missing", "admin").message).toBe("Could not sign in. Check your connection and try again.");
    expect(authError("Auth session missing", "reset").message).toBe("Could not save the new password. Try again.");
    // A password problem that is not one we know stays a password problem, never a length rule.
    expect(authError("Something about the password failed", "login").message).toBe("Email or password is not correct.");
    expect(authError("Something about the password failed", "register").message).toBe("We could not accept that password. Choose another one.");
  });

  it("states the password rule in the same words everywhere", () => {
    expect(PASSWORD_RULE_HINT).toBe("At least 8 characters.");
    expect(passwordProblem("short")).toContain("at least 8 characters");
  });
});

describe("resetCodeError", () => {
  // The server's real answer to a wrong code and to an old code is the same sentence.
  const fromServer = "Token has expired or is invalid";

  it("does not tell a shopper who mistyped the code that it has expired", () => {
    const message = resetCodeError(fromServer);
    expect(message).toContain("not right");
    expect(message).not.toMatch(/has expired/i);
    expect(message).toContain("send a new code");
  });

  it("says to wait when there were too many tries", () => {
    expect(resetCodeError("Email rate limit exceeded")).toBe("Too many tries. Wait a minute and try again.");
  });
});

describe("what counts as a wrong try", () => {
  it("counts a refused email or password", () => {
    expect(isWrongSignIn("Invalid login credentials")).toBe(true);
    expect(isWrongSignIn("Invalid email or password")).toBe(true);
  });

  it("does not count a lost connection, a busy server or an unconfirmed email", () => {
    expect(isWrongSignIn("Failed to fetch")).toBe(false);
    expect(isWrongSignIn("Request rate limit reached")).toBe(false);
    expect(isWrongSignIn("Email not confirmed")).toBe(false);
  });

  it("counts a refused code, but not a busy server", () => {
    expect(isWrongCode("Token has expired or is invalid")).toBe(true);
    expect(isWrongCode("Email rate limit exceeded")).toBe(false);
    expect(isWrongCode("Failed to fetch")).toBe(false);
  });
});

describe("safeNext", () => {
  it("keeps safe internal paths and query strings", () => {
    expect(safeNext("/account")).toBe("/account");
    expect(safeNext("/checkout?buy=3&qty=2")).toBe("/checkout?buy=3&qty=2");
  });

  it("rejects open redirects including encoded tabs, protocol-relative URLs, and external origins", () => {
    for (const bad of [null, "", "//example.com", "/\\example.com", "/%09/example.com", "/%0a/example.com", "https://example.com/account", "javascript:alert(1)"]) {
      expect(safeNext(bad), String(bad)).toBe("/account");
    }
  });
});
