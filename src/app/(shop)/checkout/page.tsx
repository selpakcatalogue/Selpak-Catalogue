import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { getSettings } from "@/lib/catalog";
import { formatPrice, imageUrl } from "@/lib/format";
import { shippingFor } from "@/lib/products-client";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

async function CheckoutContent() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/checkout");

  const supabase = await createClient();
  const [settings, { data: cart }, { data: addresses }] = await Promise.all([
    getSettings(),
    supabase
      .from("cart_items")
      .select("quantity, products(id, name, size_label, price, stock, is_active, product_images(path, sort_order))")
      .order("product_id"),
    supabase.from("addresses").select("id, full_name, phone, line1, line2, city, state, pincode, is_default").order("is_default", { ascending: false }).order("id"),
  ]);

  const lines = (cart ?? []).flatMap((row) => (row.products ? [{ quantity: row.quantity, product: row.products }] : []));
  if (lines.length === 0) redirect("/cart");
  // Anything that cannot be bought sends the customer back to the cart, where it is explained.
  if (lines.some(({ product, quantity }) => !product.is_active || product.stock < quantity)) redirect("/cart");

  const subtotal = lines.reduce((sum, { product, quantity }) => sum + Number(product.price) * quantity, 0);
  const shipping = shippingFor(subtotal, settings.shipping_fee, settings.free_shipping_min);
  const total = subtotal + shipping;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
      <CheckoutForm
        addresses={addresses ?? []}
        total={total}
        codEnabled={settings.cod_enabled}
        onlineEnabled={settings.online_payment_enabled}
        testMode={settings.payment_test_mode}
      />

      <aside className="h-fit rounded-lg bg-secondary p-6 lg:sticky lg:top-36" aria-labelledby="checkout-summary">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 id="checkout-summary" className="text-xl font-bold">
            Your order
          </h2>
          <Link href="/cart" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
            Edit cart
          </Link>
        </div>
        <ul className="space-y-3">
          {lines.map(({ product, quantity }) => {
            const image = [...product.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
            return (
              <li key={product.id} className="flex items-center gap-3 text-sm">
                <Image src={imageUrl(image?.path)} alt="" width={48} height={48} className="size-12 shrink-0 rounded bg-background object-contain p-0.5" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{product.name}</span>
                  <span className="tabular text-muted-foreground">
                    {product.size_label ? `${product.size_label}, ` : ""}Qty {quantity}
                  </span>
                </span>
                <span className="tabular font-semibold">{formatPrice(Number(product.price) * quantity)}</span>
              </li>
            );
          })}
        </ul>
        <dl className="tabular mt-5 space-y-2 border-t pt-4 text-sm">
          <div className="flex justify-between">
            <dt>Items</dt>
            <dd>{formatPrice(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
          </div>
          <div className="flex justify-between border-t pt-3 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatPrice(total)}</dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <div className="shell py-8">
      <h1 className="mb-8 text-3xl font-bold sm:text-4xl">Checkout</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-secondary" aria-busy="true" aria-label="Loading checkout" />}>
        <CheckoutContent />
      </Suspense>
    </div>
  );
}
