"use client";

import { useActionState, useState } from "react";
import { saveCoupon } from "@/lib/actions/admin";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import type { FormState } from "@/lib/validation";
import { Field, FormMessage, inputClass, SubmitButton, Toggle } from "./ui";

export interface CouponValues {
  id?: number;
  code: string;
  description: string;
  kind: "percent" | "flat";
  value: number | null;
  min_order: number;
  max_discount: number | null;
  starts_on: string;
  ends_on: string;
  usage_limit: number | null;
  per_customer_limit: number;
  is_active: boolean;
}

const initial: FormState = { ok: false };

export function CouponForm({ coupon }: { coupon: CouponValues }) {
  const [state, action, pending] = useActionState(saveCoupon, initial);
  const [kind, setKind] = useState(coupon.kind);
  const s = coupon.id ? `-${coupon.id}` : "-new";

  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} noValidate className="grid gap-4 sm:grid-cols-2">
      {coupon.id && <input type="hidden" name="id" value={coupon.id} />}
      <Field
        name="code"
        label="Coupon code"
        state={state}
        id={`coupon-code${s}`}
        defaultValue={coupon.code}
        required
        maxLength={20}
        autoCapitalize="characters"
        placeholder="SAVE10"
        hint="What customers type at checkout. Letters and numbers only."
        style={{ textTransform: "uppercase" }}
      />
      <Field name="description" label="Short description" state={state} id={`coupon-description${s}`} defaultValue={coupon.description} maxLength={120} placeholder="10% off your first order" hint="Optional. Shown to the customer when the code works." />

      <Field name="kind" label="Discount type" state={state} id={`coupon-kind${s}`}>
        <select id={`coupon-kind${s}`} name="kind" value={kind} onChange={(event) => setKind(event.target.value as CouponValues["kind"])} className={inputClass}>
          <option value="percent">Percentage off (%)</option>
          <option value="flat">Fixed amount off (₹)</option>
        </select>
      </Field>
      <Field
        name="value"
        label={kind === "percent" ? "Discount (%)" : "Discount (₹)"}
        state={state}
        id={`coupon-value${s}`}
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        max={kind === "percent" ? 90 : undefined}
        defaultValue={coupon.value ?? ""}
        required
      />
      <Field name="min_order" label="Minimum order (₹)" state={state} id={`coupon-min${s}`} type="number" inputMode="decimal" min={0} step="0.01" defaultValue={coupon.min_order} hint="Use 0 for any order value." />
      {kind === "percent" ? (
        <Field name="max_discount" label="Largest discount (₹)" state={state} id={`coupon-max${s}`} type="number" inputMode="decimal" min={0} step="0.01" defaultValue={coupon.max_discount ?? ""} hint="Optional cap, e.g. 10% off up to ₹100." />
      ) : (
        <div className="hidden sm:block" />
      )}
      <Field name="starts_on" label="First day" state={state} id={`coupon-start${s}`} type="date" defaultValue={coupon.starts_on} hint="Optional. Leave empty to start now." />
      <Field name="ends_on" label="Last day" state={state} id={`coupon-end${s}`} type="date" defaultValue={coupon.ends_on} hint="Optional. Leave empty to keep it running." />
      <Field name="usage_limit" label="Total uses allowed" state={state} id={`coupon-uses${s}`} type="number" inputMode="numeric" min={1} step={1} defaultValue={coupon.usage_limit ?? ""} hint="Optional. Leave empty for no limit." />
      <Field name="per_customer_limit" label="Uses per customer" state={state} id={`coupon-per${s}`} type="number" inputMode="numeric" min={1} step={1} defaultValue={coupon.per_customer_limit} required />
      <div className="sm:col-span-2">
        <Toggle name="is_active" label="Coupon is on" hint="Switch off to stop customers using it. Orders already placed keep their discount." defaultChecked={coupon.is_active} />
      </div>
      <div className="space-y-3 sm:col-span-2">
        <FormMessage state={state} />
        <SubmitButton pending={pending}>{coupon.id ? "Save coupon" : "Add coupon"}</SubmitButton>
      </div>
    </form>
  );
}
