"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useShop } from "@/components/providers/shop-provider";
import { fetchProductsByIds } from "@/lib/products-client";
import { createClient } from "@/lib/supabase/client";
import type { ProductSummary } from "@/lib/types";
import { ProductShelf } from "./product-shelf";

const cta = "mt-6 inline-flex h-12 items-center rounded-full bg-primary px-7 font-semibold text-primary-foreground hover:bg-primary/90";

export function WishlistView() {
  const { ready, userId, wishlist } = useShop();
  const supabase = useMemo(() => createClient(), []);
  const [products, setProducts] = useState<ProductSummary[] | null>(null);
  const key = [...wishlist].sort((a, b) => a - b).join(",");

  useEffect(() => {
    if (!ready || !userId) return;
    let cancelled = false;
    fetchProductsByIds(supabase, key ? key.split(",").map(Number) : [])
      .then((list) => !cancelled && setProducts(list))
      .catch(() => !cancelled && setProducts([]));
    return () => {
      cancelled = true;
    };
  }, [ready, userId, key, supabase]);

  if (!ready) {
    return <div className="h-64 animate-pulse rounded-lg bg-secondary" aria-busy="true" aria-label="Loading your wishlist" />;
  }

  if (!userId) {
    return (
      <div className="rounded-lg bg-secondary px-6 py-14 text-center">
        <p className="font-heading text-2xl font-semibold">Sign in to see your wishlist</p>
        <p className="mt-2 text-muted-foreground">Saved products stay in your account, on every device.</p>
        <Link href="/login?next=/wishlist" className={cta}>
          Sign in
        </Link>
      </div>
    );
  }

  if (products === null) {
    return <div className="h-64 animate-pulse rounded-lg bg-secondary" aria-busy="true" aria-label="Loading your wishlist" />;
  }

  if (products.length === 0) {
    return (
      <div className="rounded-lg bg-secondary px-6 py-14 text-center">
        <p className="font-heading text-2xl font-semibold">Nothing saved yet</p>
        <p className="mt-2 text-muted-foreground">Tap the heart on any product to keep it here for later.</p>
        <Link href="/shop" className={cta}>
          Browse products
        </Link>
      </div>
    );
  }

  return <ProductShelf products={products} />;
}
