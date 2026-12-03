"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth-messages";
import { cn } from "@/lib/utils";

/** A password box with a Show / Hide button, so people can check what they typed on a phone. */
export function PasswordInput({
  id,
  name,
  autoComplete,
  className,
  describedBy,
  invalid,
  required = true,
}: {
  id: string;
  name: string;
  autoComplete: "current-password" | "new-password";
  className: string;
  describedBy?: string;
  invalid?: boolean;
  required?: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={shown ? "text" : "password"}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        minLength={autoComplete === "new-password" ? PASSWORD_MIN_LENGTH : undefined}
        required={required}
        aria-describedby={describedBy}
        aria-invalid={invalid ? true : undefined}
        className={cn(className, "pr-12")}
      />
      <button
        type="button"
        onClick={() => setShown((value) => !value)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        aria-controls={id}
        className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-md text-muted-foreground hover:text-ink"
      >
        {shown ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </button>
    </div>
  );
}
