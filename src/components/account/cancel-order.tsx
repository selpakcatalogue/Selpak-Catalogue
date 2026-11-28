"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { cancelOrder } from "@/lib/actions/checkout";
import type { FormState } from "@/lib/validation";

const initial: FormState = { ok: false };

/** Cancel button with a second step, so an order is never cancelled by a stray tap. */
export function CancelOrder({ orderId }: { orderId: number }) {
  const [state, action, pending] = useActionState(cancelOrder, initial);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Order cancelled.");
    else if (state.message) toast.error(state.message);
  }, [state]);

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="h-10 rounded-full border border-destructive px-5 text-sm font-semibold text-destructive hover:bg-destructive-soft">
        Cancel order
      </button>
    );
  }

  return (
    <form action={action} className="flex flex-wrap items-center gap-3 rounded-lg bg-destructive-soft p-4">
      <input type="hidden" name="order_id" value={orderId} />
      <p className="text-sm font-medium">Cancel this order? The items go back on the shelf.</p>
      <button type="submit" disabled={pending} className="h-10 rounded-full bg-destructive px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
        {pending ? "Cancelling" : "Yes, cancel order"}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="h-10 rounded-full px-4 text-sm font-semibold hover:bg-background">
        Keep order
      </button>
    </form>
  );
}
