"use client";

import { useActionState } from "react";
import { adminSetOrderStatus, adminSetTracking } from "@/lib/actions/admin";
import { ORDER_STATUS_LABEL, ORDER_STEPS } from "@/lib/orders";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import type { OrderStatus } from "@/lib/types";
import type { FormState } from "@/lib/validation";
import { Field, FormMessage, inputClass, SubmitButton } from "./ui";

const initial: FormState = { ok: false };

export function OrderStatusForm({ orderId, status }: { orderId: number; status: OrderStatus }) {
  const [state, action, pending] = useActionState(adminSetOrderStatus, initial);
  const closed = status === "cancelled" || status === "delivered";

  if (closed) {
    return <p className="text-sm text-muted-foreground">This order is {ORDER_STATUS_LABEL[status].toLowerCase()} and can no longer be changed.</p>;
  }

  const stepIndex = ORDER_STEPS.indexOf(status);
  const nextStep = stepIndex >= 0 && stepIndex < ORDER_STEPS.length - 1 ? ORDER_STEPS[stepIndex + 1] : null;
  const allowed: OrderStatus[] = [...(nextStep ? [nextStep] : []), "cancelled"];

  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <input type="hidden" name="order_id" value={orderId} />
      <div>
        <label htmlFor="order-status" className="mb-1 block text-sm font-semibold">
          Move the order to
        </label>
        <select id="order-status" name="status" defaultValue={allowed[0]} className={inputClass}>
          {allowed.map((option) => (
            <option key={option} value={option}>
              {option === "cancelled" ? "Cancelled (stock goes back)" : ORDER_STATUS_LABEL[option]}
            </option>
          ))}
        </select>
      </div>
      <Field name="note" label="Note" maxLength={500} hint="Optional. The customer sees this in the order history." />
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Updating">
        Update order
      </SubmitButton>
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
  const [state, action, pending] = useActionState(adminSetTracking, initial);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <input type="hidden" name="order_id" value={orderId} />
      <Field name="courier" label="Courier" defaultValue={courier} maxLength={80} placeholder="Delhivery" />
      <Field name="tracking_number" label="Tracking number" defaultValue={trackingNumber} maxLength={80} />
      <Field name="tracking_url" label="Tracking link" defaultValue={trackingUrl} type="url" maxLength={300} placeholder="https://" hint="Optional. Must start with https://" />
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Save courier details</SubmitButton>
    </form>
  );
}
