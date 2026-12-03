"use client";

import { useCallback, useEffect, useState } from "react";
import { clockText, lockOpening, waitText, type LockReason } from "@/lib/attempt-limits";

interface Lock {
  /** When the wait ends, by this device's clock. */
  until: number;
  /** Milliseconds left, refreshed every second. */
  remaining: number;
  reason: LockReason;
}

/**
 * Keeps track of a "too many wrong tries" wait and counts it down.
 * `start` takes the wait the server measured, so a device with a wrong clock still counts correctly.
 */
export function useLock() {
  const [lock, setLock] = useState<Lock | null>(null);
  const until = lock?.until ?? null;

  useEffect(() => {
    if (until === null) return;
    const timer = setInterval(() => {
      const remaining = until - Date.now();
      setLock((current) => {
        if (!current || current.until !== until) return current;
        return remaining > 0 ? { ...current, remaining } : null;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);

  const start = useCallback((waitMs: number, reason: LockReason = "tries") => {
    if (waitMs > 0) setLock({ until: Date.now() + waitMs, remaining: waitMs, reason });
  }, []);
  const clear = useCallback(() => setLock(null), []);

  return { lock, locked: lock !== null, start, clear };
}

/** The red box shown while somebody has to wait, with a live countdown. */
export function LockNotice({ lock }: { lock: Lock }) {
  return (
    <div role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
      <p>{lockOpening(lock.reason)}</p>
      {/* The countdown changes every second; reading every change aloud would be noise.
          Screen readers get the fixed time instead. */}
      <p className="mt-1" aria-hidden="true">
        Try again in <span className="tabular font-semibold">{waitText(lock.remaining)}</span> (at {clockText(lock.until)}).
      </p>
      <p className="sr-only">Try again at {clockText(lock.until)}.</p>
    </div>
  );
}
