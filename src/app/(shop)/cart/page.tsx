import type { Metadata } from "next";
import { CartView } from "@/components/shop/cart-view";
import { getSettings } from "@/lib/catalog";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };

export default async function CartPage() {
  const settings = await getSettings();
  return (
    <div className="shell py-8">
      <h1 className="mb-6 text-3xl font-bold sm:text-4xl">Your cart</h1>
      <CartView shippingFee={settings.shipping_fee} freeShippingMin={settings.free_shipping_min} />
    </div>
  );
}
