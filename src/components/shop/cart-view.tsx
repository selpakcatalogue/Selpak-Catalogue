"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { MAX_QUANTITY, useShop } from "@/components/providers/shop-provider";
import { formatPrice, imageUrl, productTitle } from "@/lib/format";
import { fetchProductsByIds, shippingFor } from "@/lib/products-client";
import { createClient } from "@/lib/supabase/client";
import type { ProductSummary } from "@/lib/types";
import { QuantityStepper } from "./add-to-cart";

export function CartView({ shippingFee, freeShippingMin }: { shippingFee: number; freeShippingMin: number }) {
  const { ready, lines, userId, setQuantity, remove, whenSaved } = useShop();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [products, setProducts] = useState<ProductSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  const ids = useMemo(() => Object.keys(lines).map(Number).sort((a, b) => a - b), [lines]);
  const idsKey = ids.join(",");

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    fetchProductsByIds(supabase, ids)
      .then((list) => {
        if (!cancelled) {
          setProducts(list);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
    // idsKey stands in for ids so quantity changes do not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, idsKey, supabase]);

  if (failed) {
    return (
      <p role="alert" className="rounded-lg bg-destructive-soft p-4 text-sm font-medium text-destructive">
        Could not load your cart. Check your connection and reload the page.
      </p>
    );
  }

  if (!ready || products === null) {
    return <div className="h-64 animate-pulse rounded-lg bg-secondary" aria-busy="true" aria-label="Loading your cart" />;
  }

  if (ids.length === 0) {
    return (
      <div className="rounded-lg bg-secondary px-6 py-14 text-center">
        <p className="font-heading text-2xl font-semibold">Your cart is empty</p>
        <p className="mt-2 text-muted-foreground">Add a few things for your home and they will show up here.</p>
        <Link href="/shop" className="mt-6 inline-flex h-12 items-center rounded-full bg-primary px-7 font-semibold text-primary-foreground hover:bg-primary/90">
          Start shopping
        </Link>
      </div>
    );
  }

  const byId = new Map(products.map((p) => [p.id, p]));
  const gone = ids.filter((id) => !byId.has(id));
  const rows = ids.flatMap((id) => {
    const product = byId.get(id);
    return product ? [{ product, quantity: lines[id] }] : [];
  });
  const subtotal = rows.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
  const shipping = shippingFor(subtotal, shippingFee, freeShippingMin);
  const problems = rows.filter(({ product, quantity }) => product.stock < quantity);
  const awayFromFree = freeShippingMin > 0 && subtotal < freeShippingMin ? freeShippingMin - subtotal : 0;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
      <div>
        {gone.length > 0 && (
          <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft p-4 text-sm text-warning">
            <span>
              {gone.length === 1 ? "One product in your cart is" : `${gone.length} products in your cart are`} no longer sold.
            </span>
            <button type="button" className="font-semibold underline" onClick={() => gone.forEach((id) => void remove(id))}>
              Remove {gone.length === 1 ? "it" : "them"}
            </button>
          </div>
        )}

        <ul className="divide-y border-y">
          {rows.map(({ product, quantity }) => {
            const title = productTitle(product.name, product.size_label);
            const max = Math.min(product.stock, MAX_QUANTITY);
            return (
              <li key={product.id} className="flex gap-4 py-5">
                <Link href={`/product/${product.slug}`} className="shrink-0 rounded-md bg-secondary p-1.5">
                  <Image src={imageUrl(product.image?.path)} alt="" width={96} height={96} className="size-20 object-contain mix-blend-multiply sm:size-24" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/product/${product.slug}`} className="font-semibold hover:text-primary hover:underline">
                        {product.name}
                      </Link>
                      <p className="text-sm text-muted-foreground">{[product.size_label, product.brand].filter(Boolean).join(", ")}</p>
                    </div>
                    <p className="tabular shrink-0 font-bold">{formatPrice(product.price * quantity)}</p>
                  </div>

                  {product.stock <= 0 ? (
                    <p className="text-sm font-semibold text-destructive">Out of stock. Remove it to continue.</p>
                  ) : product.stock < quantity ? (
                    <p className="text-sm font-semibold text-destructive">Only {product.stock} left. Lower the quantity.</p>
                  ) : null}

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                    <QuantityStepper value={quantity} max={max} label={`Quantity of ${title}`} onChange={(next) => void setQuantity(product.id, next)} />
                    <span className="tabular text-sm text-muted-foreground">{formatPrice(product.price)} each</span>
                    <button
                      type="button"
                      onClick={() => void remove(product.id)}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden />
                      Remove<span className="sr-only"> {title}</span>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="h-fit rounded-lg bg-secondary p-6 lg:sticky lg:top-36" aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="text-xl font-bold">
          Order summary
        </h2>
        <dl className="tabular mt-4 space-y-2 text-sm">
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
            <dd>{formatPrice(subtotal + shipping)}</dd>
          </div>
        </dl>
        {awayFromFree > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">Add {formatPrice(awayFromFree)} more for free delivery.</p>
        )}

        {problems.length > 0 || rows.length === 0 ? (
          <p className="mt-5 text-sm font-medium text-destructive" role="status">
            Fix the items marked above to continue.
          </p>
        ) : (
          <Link
            href={userId ? "/checkout" : "/login?next=/checkout"}
            prefetch={false}
            onClick={async (event) => {
              if (!userId) return;
              // Checkout reads the cart on the server, so let the last change finish saving first.
              event.preventDefault();
              await whenSaved();
              router.push("/checkout");
            }}
            className="mt-5 flex h-12 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
          >
            {userId ? "Go to checkout" : "Sign in to check out"}
          </Link>
        )}
        <Link href="/shop" className="mt-3 block text-center text-sm font-medium text-primary underline-offset-4 hover:underline">
          Keep shopping
        </Link>
      </aside>
    </div>
  );
}
