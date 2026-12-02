import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { CheckoutSteps } from "@/components/shop/checkout-steps";
import { getSettings } from "@/lib/catalog";
import { formatPrice, imageUrl } from "@/lib/format";
import { shippingFor } from "@/lib/products-client";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { PincodeAnswer } from "@/lib/types";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

interface Line {
  quantity: number;
  product: { id: number; name: string; size_label: string | null; price: number; mrp: number; stock: number; is_active: boolean; product_images: { path: string; sort_order: number }[] };
}

async function CheckoutContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const buyId = Number(Array.isArray(query.buy) ? query.buy[0] : query.buy);
  const buyQty = Math.min(50, Math.max(1, Math.floor(Number(Array.isArray(query.qty) ? query.qty[0] : query.qty) || 1)));
  const isBuyNow = Number.isInteger(buyId) && buyId > 0;
  const here = isBuyNow ? `/checkout?buy=${buyId}&qty=${buyQty}` : "/checkout";
  const couponInput = String(Array.isArray(query.coupon) ? query.coupon[0] : (query.coupon ?? ""))
    .trim()
    .toUpperCase()
    .slice(0, 20);

  const userId = await getUserId();
  if (!userId) redirect(`/login?next=${encodeURIComponent(here)}`);

  const supabase = await createClient();
  const productColumns = "id, name, size_label, price, mrp, stock, is_active, product_images(path, sort_order)";
  const [settings, linesResult, { data: addresses }] = await Promise.all([
    getSettings(),
    isBuyNow
      ? supabase.from("products").select(productColumns).eq("id", buyId).maybeSingle().then(({ data }) => (data ? [{ quantity: buyQty, product: data }] : []))
      : supabase
          .from("cart_items")
          .select(`quantity, products(${productColumns})`)
          .order("product_id")
          .then(({ data }) => (data ?? []).flatMap((row) => (row.products ? [{ quantity: row.quantity, product: row.products }] : []))),
    supabase.from("addresses").select("id, full_name, phone, line1, line2, city, state, pincode, is_default").order("is_default", { ascending: false }).order("id"),
  ]);
  // Whether the store delivers to each saved address, and in how many days (asked once per PIN code).
  const pincodes = [...new Set((addresses ?? []).map((a) => a.pincode))].slice(0, 20);
  const answers = await Promise.all(pincodes.map((pincode) => supabase.rpc("check_pincode", { p_pincode: pincode })));
  const delivery: Record<string, PincodeAnswer> = {};
  pincodes.forEach((pincode, index) => {
    const answer = answers[index].data as unknown as PincodeAnswer | null;
    if (answer) delivery[pincode] = answer;
  });

  const lines = (linesResult as unknown as Line[]).map((l) => ({ ...l, product: { ...l.product, price: Number(l.product.price), mrp: Number(l.product.mrp) } }));

  if (lines.length === 0) redirect(isBuyNow ? "/shop" : "/cart");
  const blocked = lines.find(({ product, quantity }) => !product.is_active || product.stock < quantity);
  if (blocked) {
    if (!isBuyNow) redirect("/cart"); // explained there
    return (
      <div className="panel p-6">
        <h2 className="text-xl font-bold">{blocked.product.is_active ? `Only ${blocked.product.stock} left` : "No longer on sale"}</h2>
        <p className="mt-2 text-muted-foreground">
          {blocked.product.is_active && blocked.product.stock > 0 ? "Choose a smaller quantity on the product page." : "This product cannot be ordered right now."}
        </p>
        <Link href="/shop" className="mt-4 inline-flex h-11 items-center rounded-full bg-primary px-5 font-semibold text-primary-foreground">
          Continue shopping
        </Link>
      </div>
    );
  }

  const subtotal = lines.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
  const mrpTotal = lines.reduce((sum, { product, quantity }) => sum + product.mrp * quantity, 0);

  // The coupon is checked by the database (the same check runs again when the order is placed).
  let coupon: { code: string; description: string | null; discount: number } | null = null;
  let couponError: string | null = null;
  if (couponInput) {
    const { data, error } = await supabase.rpc("check_coupon", { p_code: couponInput, p_subtotal: subtotal });
    if (error) couponError = error.code === "P0001" ? error.message : "Could not check the coupon. Try again.";
    else if (data?.[0]) coupon = { code: data[0].code, description: data[0].description, discount: Number(data[0].discount) };
  }
  const couponDiscount = coupon?.discount ?? 0;
  const shipping = shippingFor(subtotal - couponDiscount, settings.shipping_fee, settings.free_shipping_min);
  const total = subtotal - couponDiscount + shipping;
  const saved = mrpTotal - subtotal;
  const withoutCoupon = isBuyNow ? here : "/checkout";

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
      <CheckoutForm
        addresses={addresses ?? []}
        delivery={delivery}
        total={total}
        codEnabled={settings.cod_enabled}
        onlineEnabled={settings.online_payment_enabled}
        testMode={settings.payment_test_mode}
        buyNow={isBuyNow ? { productId: buyId, quantity: buyQty } : undefined}
        couponCode={coupon?.code}
        // One token per checkout page: if the order is sent twice, only one is placed.
        clientToken={randomUUID()}
      />

      <aside className="h-fit panel p-6 lg:sticky lg:top-36" aria-labelledby="checkout-summary">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 id="checkout-summary" className="text-xl font-bold">
            {isBuyNow ? "Buying now" : "Your order"}
          </h2>
          <Link href={isBuyNow ? "/shop" : "/cart"} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
            {isBuyNow ? "Change" : "Edit cart"}
          </Link>
        </div>
        <ul className="space-y-3">
          {lines.map(({ product, quantity }) => {
            const image = [...product.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
            return (
              <li key={product.id} className="flex items-center gap-3 text-sm">
                <Image src={imageUrl(image?.path)} alt="" width={48} height={48} className="size-12 shrink-0 rounded bg-card object-contain p-0.5" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{product.name}</span>
                  <span className="tabular text-muted-foreground">
                    {product.size_label ? `${product.size_label}, ` : ""}Qty {quantity}
                  </span>
                </span>
                <span className="tabular font-semibold">{formatPrice(product.price * quantity)}</span>
              </li>
            );
          })}
        </ul>
        <div className="mt-5 border-t pt-4">
          {coupon ? (
            <div className="flex items-start justify-between gap-3 rounded-md bg-success-soft p-3 text-sm" role="status">
              <span>
                <span className="block font-semibold text-success">
                  {coupon.code} applied: you save {formatPrice(coupon.discount)}
                </span>
                {coupon.description && <span className="text-muted-foreground">{coupon.description}</span>}
              </span>
              <Link href={withoutCoupon} className="shrink-0 font-semibold text-primary hover:underline">
                Remove
              </Link>
            </div>
          ) : (
            <form action="/checkout" className="space-y-1.5">
              {isBuyNow && (
                <>
                  <input type="hidden" name="buy" value={buyId} />
                  <input type="hidden" name="qty" value={buyQty} />
                </>
              )}
              <label htmlFor="coupon-code" className="block text-sm font-semibold">
                Coupon code
              </label>
              <div className="flex gap-2">
                <input
                  id="coupon-code"
                  name="coupon"
                  defaultValue={couponInput}
                  maxLength={20}
                  autoCapitalize="characters"
                  autoComplete="off"
                  aria-invalid={couponError ? true : undefined}
                  aria-describedby={couponError ? "coupon-error" : undefined}
                  className="h-10 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-sm uppercase aria-invalid:border-destructive"
                />
                <button type="submit" className="h-10 shrink-0 rounded-full border border-primary px-4 text-sm font-semibold text-primary hover:bg-accent">
                  Apply
                </button>
              </div>
              {couponError && (
                <p id="coupon-error" role="alert" className="text-sm text-destructive">
                  {couponError}
                </p>
              )}
            </form>
          )}
        </div>

        <dl className="tabular mt-5 space-y-2 border-t pt-4 text-sm">
          <div className="flex justify-between">
            <dt>Price ({lines.reduce((n, l) => n + l.quantity, 0)} items)</dt>
            <dd>{formatPrice(mrpTotal)}</dd>
          </div>
          {saved > 0 && (
            <div className="flex justify-between text-success">
              <dt>Discount on MRP</dt>
              <dd>-{formatPrice(saved)}</dd>
            </div>
          )}
          {coupon && (
            <div className="flex justify-between text-success">
              <dt>Coupon ({coupon.code})</dt>
              <dd>-{formatPrice(coupon.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{shipping === 0 ? <span className="font-semibold text-success">Free</span> : formatPrice(shipping)}</dd>
          </div>
          <div className="flex justify-between border-t pt-3 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatPrice(total)}</dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">Prices include all taxes.</p>
        {saved + couponDiscount > 0 && <p className="mt-3 text-sm font-semibold text-success">You save {formatPrice(saved + couponDiscount)} on this order</p>}
      </aside>
    </div>
  );
}

export default function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  return (
    <div className="shell py-8">
      <CheckoutSteps current={1} />
      <h1 className="mb-8 text-3xl font-bold sm:text-4xl">Checkout</h1>
      <Suspense fallback={<div className="h-96 animate-pulse panel" aria-busy="true" aria-label="Loading checkout" />}>
        <CheckoutContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
