"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { setUserRole } from "@/lib/actions/admin";
import type { FormState } from "@/lib/validation";
import { inputClass } from "./ui";

const initial: FormState = { ok: false };

/** Role picker for one person. Saves as soon as a choice is made. */
export function RoleForm({ userId, name, role }: { userId: string; name: string; role: "customer" | "staff" | "admin" }) {
  const [state, action, pending] = useActionState(setUserRole, initial);

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Role updated.");
    else if (state.message) toast.error(state.message);
  }, [state]);

  return (
    <form action={action}>
      <input type="hidden" name="user_id" value={userId} />
      <label htmlFor={`role-${userId}`} className="sr-only">
        Role of {name}
      </label>
      <select
        id={`role-${userId}`}
        name="role"
        defaultValue={role}
        disabled={pending}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
        className={`${inputClass} h-9 w-32`}
      >
        <option value="customer">Customer</option>
        <option value="staff">Staff</option>
        <option value="admin">Admin</option>
      </select>
    </form>
  );
}
