"use client";

import { useActionState } from "react";
import { AddressForm, type AddressValues } from "@/components/account/address-form";
import { placeOrder } from "@/lib/actions/checkout";
import { formatPrice } from "@/lib/format";
import type { FormState } from "@/lib/validation";

interface Address extends AddressValues {
  id: number;
  is_default: boolean;
}

const initial: FormState = { ok: false };
const option = "flex cursor-pointer items-start gap-3 rounded-lg border p-4 has-checked:border-primary has-checked:bg-accent";

export function CheckoutForm({
  addresses,
  total,
  codEnabled,
  onlineEnabled,
  testMode,
}: {
  addresses: Address[];
  total: number;
  codEnabled: boolean;
  onlineEnabled: boolean;
  testMode: boolean;
}) {
  const [state, action, pending] = useActionState(placeOrder, initial);
  const defaultAddress = addresses.find((a) => a.is_default) ?? addresses[0];
  const defaultMethod = codEnabled ? "cod" : "online";

  return (
    <div className="space-y-10">
      <section aria-labelledby="address-heading">
        <h2 id="address-heading" className="mb-4 text-xl font-bold">
          1. Delivery address
        </h2>
        {addresses.length === 0 ? (
          <div className="rounded-lg bg-secondary p-6">
            <p className="mb-4 text-sm text-muted-foreground">Add the address where we should deliver this order.</p>
            <AddressForm />
          </div>
        ) : (
          <>
            {/* The order form holds only the address choice; later fields join it through form="order-form". */}
            <form id="order-form" action={action}>
              <fieldset>
                <legend className="sr-only">Choose a delivery address</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {addresses.map((address) => (
                    <label key={address.id} className={option}>
                      <input type="radio" name="address_id" value={address.id} defaultChecked={address.id === defaultAddress?.id} required className="mt-1 size-4 accent-primary" />
                      <span className="text-sm">
                        <span className="block font-semibold">{address.full_name}</span>
                        {address.line1}
                        {address.line2 ? `, ${address.line2}` : ""}, {address.city}, {address.state} {address.pincode}
                        <span className="block text-muted-foreground">Mobile: {address.phone}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </form>
            <details className="mt-4 rounded-lg bg-secondary p-4" key={addresses.length}>
              <summary className="cursor-pointer text-sm font-semibold text-primary">Deliver to a new address</summary>
              <div className="mt-4">
                <AddressForm />
              </div>
            </details>
          </>
        )}
      </section>

      {addresses.length > 0 && (
        <div className="space-y-10">
          <fieldset>
            <legend className="mb-4 text-xl font-bold">2. Payment</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {codEnabled && (
                <label className={option}>
                  <input form="order-form" type="radio" name="payment_method" value="cod" defaultChecked={defaultMethod === "cod"} required className="mt-1 size-4 accent-primary" />
                  <span className="text-sm">
                    <span className="block font-semibold">Cash on delivery</span>
                    Pay {formatPrice(total)} when the order arrives.
                  </span>
                </label>
              )}
              {onlineEnabled && (
                <label className={option}>
                  <input form="order-form" type="radio" name="payment_method" value="online" defaultChecked={defaultMethod === "online"} required className="mt-1 size-4 accent-primary" />
                  <span className="text-sm">
                    <span className="block font-semibold">Pay online</span>
                    {testMode ? "Test mode: no real money is taken." : "UPI, card or net banking."}
                  </span>
                </label>
              )}
            </div>
            {!codEnabled && !onlineEnabled && (
              <p role="alert" className="text-sm font-medium text-destructive">
                The store is not taking orders right now. Try again later.
              </p>
            )}
          </fieldset>

          <div>
            <label htmlFor="order-note" className="mb-1.5 block text-xl font-bold">
              3. Note for delivery <span className="text-base font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea form="order-form" id="order-note" name="note" rows={2} maxLength={500} placeholder="Gate code, landmark or a good time to deliver" className="w-full max-w-xl rounded-md border border-input bg-background p-3 text-base" />
          </div>

          {state.message && !state.ok && (
            <p role="alert" className="rounded-md bg-destructive-soft p-4 text-sm font-medium text-destructive">
              {state.message}
            </p>
          )}

          <button
            form="order-form"
            type="submit"
            disabled={pending || (!codEnabled && !onlineEnabled)}
            className="h-13 w-full rounded-full bg-primary px-8 py-3.5 text-base font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60 sm:w-auto"
          >
            {pending ? "Placing your order" : `Place order for ${formatPrice(total)}`}
          </button>
        </div>
      )}
    </div>
  );
}
