"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ProductSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ProductTile } from "./product-shelf";

interface Chunk {
  page: number;
  items: ProductSummary[];
}

/**
 * The product list with a "Show more products" button instead of page numbers.
 * The first products come with the page; each press adds the next ones underneath, without
 * leaving the page. The address keeps count (?page=3), so coming back, reloading or sharing
 * the link shows the same list. Without JavaScript the button is a plain link that does the same.
 */
export function ProductGrid({
  initialItems,
  total,
  loadedPages,
  pageSize,
  basePath,
  linkQuery,
  apiQuery,
  eagerCount = 0,
  className,
}: {
  initialItems: ProductSummary[];
  total: number;
  /** How many pages the server already sent. */
  loadedPages: number;
  pageSize: number;
  basePath: string;
  /** The filters for this page's own address (no page number). */
  linkQuery: string;
  /** The filters for the "more products" request (always names the category). */
  apiQuery: string;
  eagerCount?: number;
  className?: string;
}) {
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [liveTotal, setLiveTotal] = useState<number | null>(null);
  const [ended, setEnded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const focusFrom = useRef<number | null>(null);
  const busy = useRef(false);

  // The server's products first, then what was fetched here. A product never shows twice,
  // even if the catalogue changed between two requests.
  const items = useMemo(() => {
    const seen = new Set<number>();
    const merged: ProductSummary[] = [];
    for (const product of [...initialItems, ...chunks.flatMap((chunk) => chunk.items)]) {
      if (seen.has(product.id)) continue;
      seen.add(product.id);
      merged.push(product);
    }
    return merged;
  }, [initialItems, chunks]);

  const shownTotal = Math.max(liveTotal ?? total, items.length);
  const pagesLoaded = Math.max(loadedPages, ...chunks.map((chunk) => chunk.page));
  const hasMore = !ended && items.length < shownTotal && pagesLoaded * pageSize < shownTotal;
  const hrefFor = (page: number) => {
    const query = [linkQuery, page > 1 ? `page=${page}` : ""].filter(Boolean).join("&");
    return query ? `${basePath}?${query}` : basePath;
  };

  // After new products are added, keyboard and screen reader users continue from the first new one.
  useEffect(() => {
    if (focusFrom.current === null) return;
    const card = list.current?.children[focusFrom.current];
    focusFrom.current = null;
    card?.querySelector<HTMLAnchorElement>("h3 a")?.focus({ preventScroll: true });
  }, [items.length]);

  async function showMore(event: React.MouseEvent<HTMLAnchorElement>) {
    // A new tab or window should still get the plain link.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setFailed(false);
    const before = items.length;
    try {
      let page = pagesLoaded + 1;
      // If a page brings nothing new (the catalogue moved under us), try the one after it once.
      for (let attempt = 0; attempt < 2; attempt += 1, page += 1) {
        const response = await fetch(`/api/products?${[apiQuery, `page=${page}`].filter(Boolean).join("&")}`);
        if (!response.ok) throw new Error(`status ${response.status}`);
        const data = (await response.json()) as { items: ProductSummary[]; total: number };
        if (data.items.length === 0) {
          setEnded(true);
          break;
        }
        const known = new Set(items.map((product) => product.id));
        const fresh = data.items.some((product) => !known.has(product.id));
        setChunks((current) => [...current, { page, items: data.items }]);
        setLiveTotal(data.total);
        window.history.replaceState(null, "", hrefFor(page));
        if (fresh) {
          focusFrom.current = before;
          break;
        }
      }
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  return (
    <>
      <ul ref={list} className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4", className)}>
        {items.map((product, index) => (
          <ProductTile key={product.id} product={product} eager={index < eagerCount} />
        ))}
      </ul>

      {(hasMore || items.length > pageSize) && (
        <div className="mt-8 flex flex-col items-center gap-3 text-sm">
          <p className="tabular text-muted-foreground">
            Showing {items.length} of {shownTotal}
          </p>
          {hasMore && (
            <a
              href={hrefFor(pagesLoaded + 1)}
              onClick={showMore}
              aria-busy={loading || undefined}
              className="inline-flex h-11 min-w-56 items-center justify-center rounded-full border border-primary bg-card px-6 font-semibold text-primary hover:bg-primary hover:text-primary-foreground hover:no-underline"
            >
              {loading ? "Loading more" : "Show more products"}
            </a>
          )}
          {failed && (
            <p role="alert" className="text-destructive">
              Could not load more products. Check your connection and try again.
            </p>
          )}
        </div>
      )}
    </>
  );
}
