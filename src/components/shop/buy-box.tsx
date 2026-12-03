"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart, Zap } from "lucide-react";
import { toast } from "sonner";
import { MAX_QUANTITY, useShop } from "@/components/providers/shop-provider";

/**
 * Product page buttons, like other shopping apps: a quantity picker, "Add to cart" and "Buy now".
 * Buy now skips the cart and goes straight to checkout with just this product.
 * On phones the two buttons stick to the bottom of the screen.
 */
export function BuyBox({ productId, name, stock }: { productId: number; name: string; stock: number }) {
  const { lines, add, ready } = useShop();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const inCart = lines[productId] ?? 0;
  const max = Math.min(stock, MAX_QUANTITY, 10);

  if (stock <= 0) {
    return (
      <p className="text-base font-semibold text-destructive" role="status">
        Out of stock
      </p>
    );
  }

  const buyNow = () => router.push(`/checkout?buy=${productId}&qty=${quantity}`);
  const addToCart = async () => {
    setBusy(true);
    const saved = await add(productId, quantity);
    setBusy(false);
    if (saved) toast.success(`Added to cart: ${name}`, { action: { label: "View cart", onClick: () => router.push("/cart") } });
  };

  const buttons = (
    <>
      {ready && inCart > 0 ? (
        <Link
          href="/cart"
          className="inline-flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full border-[1.5px] border-primary bg-card px-6 text-base font-bold text-blue-700 hover:bg-secondary md:flex-none"
        >
          <ShoppingCart className="size-5" aria-hidden />
          Go to cart
        </Link>
      ) : (
        <button
          type="button"
          onClick={addToCart}
          disabled={busy}
          className="inline-flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full border-[1.5px] border-primary bg-card px-6 text-base font-bold text-blue-700 hover:bg-secondary disabled:opacity-60 md:flex-none"
        >
          <ShoppingCart className="size-5" aria-hidden />
          Add to cart<span className="sr-only"> — {name}</span>
        </button>
      )}
      <button
        type="button"
        onClick={buyNow}
        className="inline-flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-tag px-8 text-base font-bold text-tag-foreground hover:bg-[#FFBB14] md:flex-none"
      >
        <Zap className="size-5" aria-hidden />
        Buy now
      </button>
    </>
  );

  return (
    <div>
      <label className="flex items-center gap-3 text-sm font-semibold">
        Quantity
        <select
          value={quantity}
          onChange={(event) => setQuantity(Number(event.target.value))}
          className="h-10 rounded-md border-[1.5px] border-input bg-card px-3 text-base"
        >
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-4 hidden flex-wrap gap-3 md:flex">{buttons}</div>
      <div className="fixed inset-x-0 bottom-14 z-30 flex gap-3 border-t bg-card px-4 py-3 shadow-[0_-6px_20px_rgba(11,33,84,0.08)] md:hidden">{buttons}</div>
    </div>
  );
}
