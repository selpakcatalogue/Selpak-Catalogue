"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchProductsByIds } from "@/lib/products-client";
import type { ProductSummary } from "@/lib/types";
import { ProductShelf } from "./product-shelf";

// Kept only in this browser (no account, nothing sent anywhere), so it also works for guests.
const KEY = "recently-viewed";
const KEEP = 12;

function readIds(): number[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is number => Number.isInteger(id) && id > 0).slice(0, KEEP) : [];
  } catch {
    return [];
  }
}

/** Put on a product page: remembers that this product was looked at. */
export function TrackView({ productId }: { productId: number }) {
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify([productId, ...readIds().filter((id) => id !== productId)].slice(0, KEEP)));
    } catch {
      // Private window or storage switched off: nothing to remember.
    }
  }, [productId]);
  return null;
}

/** "Recently viewed" shelf, with today's price and stock. Shows nothing until there is something to show. */
export function RecentlyViewed({ excludeId, limit = 4, className = "mt-16" }: { excludeId?: number; limit?: number; className?: string }) {
  const [products, setProducts] = useState<ProductSummary[]>([]);

  useEffect(() => {
    const ids = readIds()
      .filter((id) => id !== excludeId)
      .slice(0, limit);
    if (ids.length === 0) return;
    let live = true;
    fetchProductsByIds(createClient(), ids)
      .then((found) => {
        if (!live) return;
        const byId = new Map(found.map((p) => [p.id, p]));
        setProducts(ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])));
      })
      .catch(() => {
        // Not important enough to show an error; the shelf just stays hidden.
      });
    return () => {
      live = false;
    };
  }, [excludeId, limit]);

  if (products.length === 0) return null;
  return (
    <section className={className} aria-labelledby="recently-viewed-heading">
      <h2 id="recently-viewed-heading" className="mb-6 text-2xl font-bold">
        Recently viewed
      </h2>
      <ProductShelf products={products} />
    </section>
  );
}
