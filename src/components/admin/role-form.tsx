"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { setUserRole } from "@/lib/actions/admin";
import type { FormState } from "@/lib/validation";
import { inputClass } from "./ui";

const initial: FormState = { ok: false };
type Role = "customer" | "staff" | "admin";

/**
 * Role picker for one person. A role decides who can open the admin panel, so nothing is saved
 * until Save is pressed: scrolling over the list or a stray key press must never change it.
 */
export function RoleForm({ userId, name, role }: { userId: string; name: string; role: Role }) {
  const [state, action, pending] = useActionState(setUserRole, initial);
  const [choice, setChoice] = useState<Role>(role);

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Role updated.");
    else if (state.message) toast.error(state.message);
  }, [state]);

  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="user_id" value={userId} />
      <label htmlFor={`role-${userId}`} className="sr-only">
        Role of {name}
      </label>
      <select id={`role-${userId}`} name="role" value={choice} onChange={(event) => setChoice(event.target.value as Role)} disabled={pending} className={`${inputClass} h-9 w-28`}>
        <option value="customer">Customer</option>
        <option value="staff">Staff</option>
        <option value="admin">Admin</option>
      </select>
      {choice !== role && (
        <button type="submit" disabled={pending} className="h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-blue-700 disabled:opacity-60">
          {pending ? "Saving" : `Save as ${choice}`}
          <span className="sr-only"> for {name}</span>
        </button>
      )}
    </form>
  );
}
