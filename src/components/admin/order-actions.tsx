"use client";

import { useActionState } from "react";
import { adminSetOrderStatus, adminSetTracking } from "@/lib/actions/admin";
import { ORDER_STATUS_LABEL } from "@/lib/orders";
import type { OrderStatus } from "@/lib/types";
import type { FormState } from "@/lib/validation";
import { Field, FormMessage, inputClass, SubmitButton } from "./ui";

const initial: FormState = { ok: false };
const ALL: OrderStatus[] = ["pending", "confirmed", "packed", "shipped", "delivered", "cancelled"];

export function OrderStatusForm({ orderId, status }: { orderId: number; status: OrderStatus }) {
  const [state, action] = useActionState(adminSetOrderStatus, initial);
  const closed = status === "cancelled" || status === "delivered";

  if (closed) {
    return <p className="text-sm text-muted-foreground">This order is {ORDER_STATUS_LABEL[status].toLowerCase()} and can no longer be changed.</p>;
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="order_id" value={orderId} />
      <div>
        <label htmlFor="order-status" className="mb-1 block text-sm font-semibold">
          Move the order to
        </label>
        <select id="order-status" name="status" defaultValue={ALL[Math.min(ALL.indexOf(status) + 1, 4)]} className={inputClass}>
          {ALL.filter((option) => option !== status).map((option) => (
            <option key={option} value={option}>
              {option === "cancelled" ? "Cancelled (stock goes back)" : ORDER_STATUS_LABEL[option]}
            </option>
          ))}
        </select>
      </div>
      <Field name="note" label="Note" maxLength={500} hint="Optional. The customer sees this in the order history." />
      <FormMessage state={state} />
      <SubmitButton pendingText="Updating">Update order</SubmitButton>
    </form>
  );
}

export function TrackingForm({
  orderId,
  courier,
  trackingNumber,
  trackingUrl,
}: {
  orderId: number;
  courier: string;
  trackingNumber: string;
  trackingUrl: string;
}) {
  const [state, action] = useActionState(adminSetTracking, initial);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="order_id" value={orderId} />
      <Field name="courier" label="Courier" defaultValue={courier} maxLength={80} placeholder="Delhivery" />
      <Field name="tracking_number" label="Tracking number" defaultValue={trackingNumber} maxLength={80} />
      <Field name="tracking_url" label="Tracking link" defaultValue={trackingUrl} type="url" maxLength={300} placeholder="https://" hint="Optional. Must start with https://" />
      <FormMessage state={state} />
      <SubmitButton>Save courier details</SubmitButton>
    </form>
  );
}
