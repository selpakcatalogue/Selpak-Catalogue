"use client";

import { useActionState } from "react";
import { saveSettings } from "@/lib/actions/admin";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import type { StoreSettings } from "@/lib/types";
import type { FormState } from "@/lib/validation";
import { Field, FormMessage, SubmitButton, Toggle } from "./ui";

const initial: FormState = { ok: false };

/** Where the store delivers has its own page (Delivery areas), so those settings are not part of this form. */
type GeneralSettings = Omit<StoreSettings, "delivery_mode" | "delivery_days_min" | "delivery_days_max">;

export function SettingsForm({ settings }: { settings: GeneralSettings }) {
  const [state, action, pending] = useActionState(saveSettings, initial);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} noValidate className="space-y-6">
      <section className="grid gap-4 panel p-5 sm:grid-cols-2" aria-labelledby="settings-store">
        <h2 id="settings-store" className="text-lg font-bold sm:col-span-2">
          Store
        </h2>
        <Field name="store_name" label="Store name" state={state} defaultValue={settings.store_name} required maxLength={60} hint="Shown in the header, the browser tab and search results." />
        <Field name="tagline" label="Tagline" state={state} defaultValue={settings.tagline ?? ""} maxLength={120} hint="One line about the store." />
        <Field name="hero_title" label="Home page headline" state={state} defaultValue={settings.hero_title ?? ""} maxLength={80} />
        <Field name="hero_subtitle" label="Home page text" state={state} defaultValue={settings.hero_subtitle ?? ""} maxLength={200} />
        <Field name="seller_name" label="Sold by" state={state} defaultValue={settings.seller_name ?? ""} maxLength={80} hint="The business that sells the products. Shown in the top bar, footer and Contact page." />
        <Field name="seller_city" label="City" state={state} defaultValue={settings.seller_city ?? ""} maxLength={60} />
        <Field name="support_phone" label="Support phone" state={state} defaultValue={settings.support_phone ?? ""} type="tel" maxLength={20} hint="Optional. Shown in the top bar and on the Contact page." />
        <Field name="support_email" label="Support email" state={state} defaultValue={settings.support_email ?? ""} type="email" hint="Optional. Shown on the Contact page." />
      </section>

      <section className="grid gap-4 panel p-5 sm:grid-cols-2" aria-labelledby="settings-announcement">
        <h2 id="settings-announcement" className="text-lg font-bold sm:col-span-2">
          Announcement bar
        </h2>
        <Field name="announcement" label="Announcement" state={state} defaultValue={settings.announcement ?? ""} maxLength={140} hint="Optional. One line at the very top of every store page, e.g. a sale. Leave empty to hide the bar." />
        <Field name="announcement_link" label="Link (optional)" state={state} defaultValue={settings.announcement_link ?? ""} maxLength={200} placeholder="/category/cleaning-supplies" hint="A page of this store, starting with /." />
      </section>

      <section className="grid gap-4 panel p-5 sm:grid-cols-2" aria-labelledby="settings-delivery">
        <h2 id="settings-delivery" className="text-lg font-bold sm:col-span-2">
          Delivery
        </h2>
        <Field name="shipping_fee" label="Delivery charge (₹)" state={state} defaultValue={settings.shipping_fee} type="number" inputMode="decimal" min={0} step="0.01" required hint="Use 0 for free delivery on every order." />
        <Field name="free_shipping_min" label="Free delivery above (₹)" state={state} defaultValue={settings.free_shipping_min} type="number" inputMode="decimal" min={0} step="0.01" required hint="Use 0 to always charge for delivery." />
      </section>

      <section className="grid gap-4 panel p-5 sm:grid-cols-2" aria-labelledby="settings-stock">
        <h2 id="settings-stock" className="text-lg font-bold sm:col-span-2">
          Stock
        </h2>
        <Field
          name="low_stock_threshold"
          label="Running low at"
          state={state}
          defaultValue={settings.low_stock_threshold}
          type="number"
          inputMode="numeric"
          min={0}
          max={10000}
          step={1}
          required
          hint="A product with this many or fewer left shows on the Dashboard and Inventory, and shoppers see “Only N left”. Use 0 to warn only when it is sold out."
        />
      </section>

      <section className="space-y-4 panel p-5" aria-labelledby="settings-payment">
        <h2 id="settings-payment" className="text-lg font-bold">
          Payment
        </h2>
        <Toggle name="cod_enabled" label="Cash on delivery" hint="Customers can pay when the order arrives." defaultChecked={settings.cod_enabled} />
        <Toggle name="online_payment_enabled" label="Online payment" hint="Shows the Pay online choice at checkout." defaultChecked={settings.online_payment_enabled} />
        <Toggle name="payment_test_mode" label="Test mode for online payment" hint="Keep this on until a real payment gateway is connected. No real money moves in test mode." defaultChecked={settings.payment_test_mode} />
      </section>

      <FormMessage state={state} />
      <SubmitButton pending={pending}>Save settings</SubmitButton>
    </form>
  );
}
