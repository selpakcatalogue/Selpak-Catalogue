"use client";

import { useActionState } from "react";
import { AddressForm, type AddressValues } from "@/components/account/address-form";
import { placeOrder } from "@/lib/actions/checkout";
import { deliveryDays } from "@/lib/delivery";
import { formatPhone, formatPrice } from "@/lib/format";
import type { PincodeAnswer } from "@/lib/types";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import type { FormState } from "@/lib/validation";

interface Address extends AddressValues {
  id: number;
  is_default: boolean;
}

const initial: FormState = { ok: false };
const option = "flex cursor-pointer items-start gap-3 rounded-lg border p-4 has-checked:border-primary has-checked:bg-accent";

export function CheckoutForm({
  addresses,
  delivery = {},
  total,
  codEnabled,
  onlineEnabled,
  testMode,
  buyNow,
  couponCode,
  clientToken,
}: {
  addresses: Address[];
  /** For each PIN code among the addresses: does the store deliver there, and in how many days. */
  delivery?: Record<string, PincodeAnswer>;
  total: number;
  codEnabled: boolean;
  onlineEnabled: boolean;
  testMode: boolean;
  /** Set when the customer pressed "Buy now" on one product. */
  buyNow?: { productId: number; quantity: number };
  /** A coupon the database already accepted for this basket. */
  couponCode?: string;
  /** Sent with the order so a second press of the button cannot place it twice. */
  clientToken: string;
}) {
  const [state, action, pending] = useActionState(placeOrder, initial);
  const defaultAddress = addresses.find((a) => a.is_default) ?? addresses[0];
  const canPayOnline = onlineEnabled && testMode;
  const defaultMethod = codEnabled ? "cod" : canPayOnline ? "online" : null;

  return (
    <div className="space-y-10">
      <section aria-labelledby="address-heading">
        <h2 id="address-heading" className="mb-4 text-xl font-bold">
          1. Delivery address
        </h2>
        {addresses.length === 0 ? (
          <div className="panel p-6">
            <p className="mb-4 text-sm text-muted-foreground">Add the address where we should deliver this order.</p>
            <AddressForm />
          </div>
        ) : (
          <>
            {/* The order form holds only the address choice; later fields join it through form="order-form". */}
            <form id="order-form" action={action} onSubmit={keepValuesSubmit(action)}>
              <input type="hidden" name="client_token" value={clientToken} />
              {couponCode && <input type="hidden" name="coupon_code" value={couponCode} />}
              {buyNow && (
                <>
                  <input type="hidden" name="buy_product_id" value={buyNow.productId} />
                  <input type="hidden" name="buy_quantity" value={buyNow.quantity} />
                </>
              )}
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
                        <span className="block text-muted-foreground">Mobile: {formatPhone(address.phone)}</span>
                        {delivery[address.pincode]?.valid &&
                          (delivery[address.pincode].serviceable ? (
                            <span className="mt-1 block font-medium text-success">
                              Delivery {deliveryDays(delivery[address.pincode].days_min ?? 0, delivery[address.pincode].days_max ?? 0)}
                            </span>
                          ) : (
                            <span className="mt-1 block font-medium text-destructive">We do not deliver to this PIN code yet</span>
                          ))}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </form>
            <details className="mt-4 panel p-4" key={addresses.length}>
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
              {canPayOnline && (
                <label className={option}>
                  <input form="order-form" type="radio" name="payment_method" value="online" defaultChecked={defaultMethod === "online"} required className="mt-1 size-4 accent-primary" />
                  <span className="text-sm">
                    <span className="block font-semibold">Pay online (test mode)</span>
                    Test mode: no real money is taken.
                  </span>
                </label>
              )}
            </div>
            {onlineEnabled && !testMode && (
              <p className="mt-3 text-sm text-muted-foreground">Online payment is temporarily unavailable until the payment gateway is connected.</p>
            )}
            {!codEnabled && !canPayOnline && (
              <p role="alert" className="text-sm font-medium text-destructive">
                The store is not taking orders right now. Try again later.
              </p>
            )}
          </fieldset>

          <div>
            <label htmlFor="order-note" className="mb-1.5 block text-xl font-bold">
              3. Note for delivery <span className="text-base font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea form="order-form" id="order-note" name="note" rows={2} maxLength={500} placeholder="Gate code, landmark or a good time to deliver" className="w-full max-w-xl rounded-md border border-input bg-card p-3 text-base" />
          </div>

          {state.message && !state.ok && (
            <p role="alert" className="rounded-md bg-destructive-soft p-4 text-sm font-medium text-destructive">
              {state.message}
            </p>
          )}

          {/* Sticks to the bottom of the screen on phones, like the "Place order" bar in shopping apps. */}
          <div className="sticky bottom-14 z-30 -mx-4 flex items-center justify-between gap-4 border-t bg-card px-4 py-3 shadow-[0_-6px_20px_rgba(11,33,84,0.08)] md:static md:mx-0 md:justify-start md:border-0 md:bg-transparent md:p-0 md:shadow-none">
            <p className="tabular md:hidden">
              <span className="block text-lg font-bold text-ink">{formatPrice(total)}</span>
              <span className="text-xs text-muted-foreground">Total to pay</span>
            </p>
            <button
              form="order-form"
              type="submit"
              disabled={pending || (!codEnabled && !canPayOnline)}
              className="h-12 rounded-full bg-tag px-8 text-base font-bold text-tag-foreground hover:bg-[#FFBB14] disabled:opacity-60"
            >
              {pending ? "Placing your order" : `Place order for ${formatPrice(total)}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
