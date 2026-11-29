"use client";

import { useActionState } from "react";
import { deleteCancelledOrders } from "@/lib/actions/admin";
import type { FormState } from "@/lib/validation";
import { ConfirmSubmit, FormMessage } from "./ui";

const initial: FormState = { ok: false };

/** Admin-only clean-up on the Cancelled tab: remove every cancelled order after a second confirmation. */
export function DeleteCancelledOrders({ count }: { count: number }) {
  const [state, action] = useActionState(deleteCancelledOrders, initial);
  return (
    <form action={action} className="panel flex flex-wrap items-center justify-between gap-3 p-4">
      <p className="text-sm text-muted-foreground">Cancelled orders are kept for your records. If these are only test orders, you can clear them out.</p>
      <ConfirmSubmit
        label={`Delete all ${count} cancelled ${count === 1 ? "order" : "orders"}`}
        question={`Delete ${count} cancelled ${count === 1 ? "order" : "orders"} for good? This cannot be undone.`}
        confirmLabel="Yes, delete them"
      />
      <FormMessage state={state} />
    </form>
  );
}
