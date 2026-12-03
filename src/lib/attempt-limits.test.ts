import { describe, expect, it } from "vitest";
import {
  attemptFailed,
  attemptStatus,
  attemptSucceeded,
  clockText,
  lockText,
  MAX_TRIES,
  OPEN_STATE,
  readAttemptState,
  triesLeftText,
  waitText,
  withTriesLeft,
} from "./attempt-limits";

type Client = Parameters<typeof attemptStatus>[0];

/** A stand-in for the database: answers every call with the same thing, and remembers the calls. */
function fakeClient(answer: { data?: unknown; error?: unknown } | Error) {
  const calls: { name: string; args: unknown }[] = [];
  const client = {
    rpc(name: string, args: unknown) {
      calls.push({ name, args });
      if (answer instanceof Error) return Promise.reject(answer);
      return Promise.resolve({ data: answer.data ?? null, error: answer.error ?? null });
    },
  };
  return { client: client as unknown as Client, calls };
}

describe("readAttemptState", () => {
  it("reads a normal answer with tries left", () => {
    expect(readAttemptState({ allowed: true, locked_until: null, wait_seconds: 0, left: 3 })).toEqual({ allowed: true, waitMs: 0, left: 3 });
  });

  it("reads a wait that was already running", () => {
    expect(readAttemptState({ allowed: false, locked_until: "2026-12-02T10:00:00Z", wait_seconds: 900, left: 0 })).toEqual({
      allowed: false,
      waitMs: 900_000,
      left: 0,
    });
  });

  it("reads the fifth wrong try: it went ahead, and the wait starts now", () => {
    expect(readAttemptState({ allowed: true, wait_seconds: 900, left: 0 })).toEqual({ allowed: true, waitMs: 900_000, left: 0 });
  });

  it("never refuses a try when there is no wait left", () => {
    // "not allowed" with nothing to wait for would lock the form with no way out.
    expect(readAttemptState({ allowed: false, wait_seconds: 0, left: 0 }).allowed).toBe(true);
  });

  it("treats anything unexpected as no limit", () => {
    for (const odd of [null, undefined, "locked", 5, [], { wait_seconds: "soon", left: "few" }]) {
      const state = readAttemptState(odd);
      expect(state.allowed).toBe(true);
      expect(state.waitMs).toBe(0);
      expect(state.left).toBeNull();
    }
  });

  it("keeps the tries left between 0 and the limit", () => {
    expect(readAttemptState({ left: 99 }).left).toBe(MAX_TRIES);
    expect(readAttemptState({ left: -4 }).left).toBe(0);
  });
});

describe("asking the database", () => {
  it("sends the kind and the email", async () => {
    const { client, calls } = fakeClient({ data: { allowed: true, wait_seconds: 0, left: 5 } });
    await attemptStatus(client, "password", "a@example.com");
    await attemptFailed(client, "reset_code", "a@example.com");
    await attemptSucceeded(client, ["password", "reset_code"]);
    expect(calls).toEqual([
      { name: "attempt_status", args: { p_kind: "password", p_email: "a@example.com" } },
      { name: "attempt_failed", args: { p_kind: "reset_code", p_email: "a@example.com" } },
      { name: "attempt_succeeded", args: { p_kinds: ["password", "reset_code"] } },
    ]);
  });

  it("lets people through when the database answers with an error", async () => {
    const { client } = fakeClient({ error: { message: "function does not exist" } });
    expect(await attemptStatus(client, "password", "a@example.com")).toEqual(OPEN_STATE);
    expect(await attemptFailed(client, "password", "a@example.com")).toEqual(OPEN_STATE);
  });

  it("lets people through when the database cannot be reached at all", async () => {
    const { client } = fakeClient(new Error("network down"));
    expect(await attemptStatus(client, "password", "a@example.com")).toEqual(OPEN_STATE);
    expect(await attemptFailed(client, "password", "a@example.com")).toEqual(OPEN_STATE);
    await expect(attemptSucceeded(client, ["password"])).resolves.toBeUndefined();
  });
});

describe("waitText", () => {
  it("shows hours and minutes for a long wait", () => {
    expect(waitText(7 * 60 * 60 * 1000)).toBe("7 h");
    expect(waitText(6 * 60 * 60 * 1000 + 59 * 60 * 1000 + 30_000)).toBe("6 h 59 min");
  });

  it("shows minutes and seconds under an hour", () => {
    expect(waitText(15 * 60 * 1000)).toBe("15 min");
    expect(waitText(14 * 60 * 1000 + 32_000)).toBe("14 min 32 sec");
  });

  it("shows seconds under a minute and never says zero", () => {
    expect(waitText(45_000)).toBe("45 sec");
    expect(waitText(400)).toBe("1 sec");
    expect(waitText(0)).toBe("1 sec");
  });
});

describe("the wait message", () => {
  // 10:15 UTC is 3:45 in the afternoon in India.
  const now = Date.UTC(2026, 11, 2, 10, 0, 0);

  it("says how long and at what time, in the store's time zone", () => {
    expect(clockText(now + 15 * 60 * 1000, "Asia/Kolkata")).toBe("3:45 pm");
    expect(lockText(15 * 60 * 1000, now, "tries", "Asia/Kolkata")).toBe("Too many wrong tries. Try again in 15 min (at 3:45 pm).");
  });

  it("uses other words when the wait is for too many emails", () => {
    expect(lockText(60 * 60 * 1000, now, "codes", "Asia/Kolkata")).toBe("Too many codes asked for. Try again in 1 h (at 4:30 pm).");
  });
});

describe("tries left", () => {
  it("says how many are left after a wrong try", () => {
    expect(triesLeftText(4)).toBe("4 tries left.");
    expect(triesLeftText(2)).toBe("2 tries left.");
    expect(triesLeftText(1)).toBe("1 try left, then you will have to wait.");
  });

  it("says nothing when there is nothing useful to say", () => {
    expect(triesLeftText(null)).toBeNull();
    expect(triesLeftText(0)).toBeNull();
    expect(triesLeftText(MAX_TRIES)).toBeNull();
  });

  it("adds the note to a message only when there is one", () => {
    expect(withTriesLeft("Email or password is not correct.", 3)).toBe("Email or password is not correct. 3 tries left.");
    expect(withTriesLeft("Email or password is not correct.", null)).toBe("Email or password is not correct.");
  });
});
