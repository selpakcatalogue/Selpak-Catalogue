"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { deliveryLine, PINCODE_PATTERN } from "@/lib/delivery";
import { createClient } from "@/lib/supabase/client";
import type { PincodeAnswer } from "@/lib/types";
import { cn } from "@/lib/utils";

// Remembered only in this browser, so the shopper does not type it on every product.
const KEY = "hs.pincode";

/** "Deliver to": the shopper types a PIN code and sees whether the store delivers there and in how many days. */
export function PincodeCheck({ className }: { className?: string }) {
  const [pin, setPin] = useState("");
  const [result, setResult] = useState<{ pin: string; answer: PincodeAnswer } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const latest = useRef(0);

  async function check(value: string, remember: boolean) {
    if (!PINCODE_PATTERN.test(value)) {
      setResult(null);
      setProblem("Enter a 6-digit PIN code.");
      return;
    }
    const turn = ++latest.current;
    setBusy(true);
    setProblem(null);
    const { data, error } = await createClient().rpc("check_pincode", { p_pincode: value });
    if (turn !== latest.current) return; // a newer check has started
    setBusy(false);
    if (error || !data) {
      setResult(null);
      setProblem("Could not check this PIN code. Try again.");
      return;
    }
    setResult({ pin: value, answer: data as unknown as PincodeAnswer });
    if (remember) {
      try {
        localStorage.setItem(KEY, value);
      } catch {
        // Private window or storage switched off: nothing to remember.
      }
    }
  }

  // Show the answer for the PIN code used last time.
  useEffect(() => {
    let saved = "";
    try {
      saved = localStorage.getItem(KEY) ?? "";
    } catch {
      return;
    }
    if (!PINCODE_PATTERN.test(saved)) return;
    void Promise.resolve().then(() => {
      setPin(saved);
      return check(saved, false);
    });
  }, []);

  const serviceable = result?.answer.serviceable;

  return (
    <div className={className}>
      <form
        className="flex flex-wrap items-end gap-2"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void check(pin.trim(), true);
        }}
      >
        <div className="min-w-0">
          <label htmlFor="pincode-check" className="mb-1 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
            <MapPin size={15} aria-hidden /> Check delivery to your PIN code
          </label>
          <input
            id="pincode-check"
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            placeholder="6-digit PIN code"
            aria-invalid={problem ? true : undefined}
            aria-describedby="pincode-check-result"
            className="tabular h-10 w-44 rounded-md border-[1.5px] border-input bg-card px-3 text-[15px] placeholder:text-[#94A2BA] aria-invalid:border-destructive"
          />
        </div>
        <button type="submit" disabled={busy} className="h-10 rounded-full border border-primary bg-card px-5 text-sm font-semibold text-primary hover:bg-secondary disabled:opacity-60">
          {busy ? "Checking" : "Check"}
        </button>
      </form>
      <p id="pincode-check-result" role="status" className={cn("mt-2 min-h-5 text-sm font-medium", problem || serviceable === false ? "text-destructive" : "text-success")}>
        {problem ?? (result ? deliveryLine(result.answer, result.pin) : "")}
      </p>
    </div>
  );
}
