"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { LayoutGrid, Search } from "lucide-react";
import type { SearchSuggestions } from "@/lib/catalog";
import { formatPrice, imageUrl } from "@/lib/format";
import { cn } from "@/lib/utils";

type Option =
  | { kind: "category"; href: string; name: string }
  | { kind: "product"; href: string; name: string; size: string | null; price: number; image: string | null }
  | { kind: "all"; href: string; name: string };

const EMPTY: SearchSuggestions = { categories: [], products: [] };

/**
 * Header search. Without JavaScript it is a plain form that opens the shop with ?q=.
 * With JavaScript it suggests categories and products while the shopper types
 * (arrow keys move through them, Enter opens one, Escape closes the list).
 */
export function SearchBox({ id, className }: { id: string; className?: string }) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState("");
  const [result, setResult] = useState<{ q: string; data: SearchSuggestions }>({ q: "", data: EMPTY });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const abort = useRef<AbortController | null>(null);

  const term = value.trim();

  useEffect(() => {
    if (term.length < 3) return;
    const timer = setTimeout(async () => {
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (!response.ok) return;
        const data = (await response.json()) as SearchSuggestions;
        setResult({ q: term, data });
        setActive(-1);
      } catch {
        // A newer search replaced this one, or the network failed: keep what is shown.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [term]);

  const data = term.length >= 3 && result.q === term ? result.data : EMPTY;
  const options: Option[] =
    term.length < 3
      ? []
      : [
          ...data.categories.map((c): Option => ({ kind: "category", href: `/category/${c.slug}`, name: c.name })),
          ...data.products.map(
            (p): Option => ({ kind: "product", href: `/product/${p.slug}`, name: p.name, size: p.size_label, price: p.price, image: p.image }),
          ),
          { kind: "all", href: `/shop?q=${encodeURIComponent(term)}`, name: `See all results for “${term}”` },
        ];
  const expanded = open && options.length > 0;
  const optionId = (index: number) => `${id}-option-${index}`;

  const go = (href: string) => {
    setOpen(false);
    setActive(-1);
    router.push(href);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && options.length) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % options.length);
    } else if (event.key === "ArrowUp" && options.length) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    } else if (event.key === "Enter" && expanded && active >= 0) {
      event.preventDefault();
      go(options[active].href);
    } else if (event.key === "Escape") {
      if (expanded) {
        event.preventDefault();
        setOpen(false);
        setActive(-1);
      } else {
        setValue("");
      }
    }
  };

  const productCount = data.products.length;

  return (
    <form action="/shop" role="search" className={cn("relative", className)} onSubmit={() => setOpen(false)}>
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          id={id}
          name="q"
          type="search"
          placeholder="Search for a product"
          autoComplete="off"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
          enterKeyHint="search"
          className="h-11 w-full rounded-full border-[1.5px] border-[var(--glass-line)] bg-white/60 pl-11 pr-12 text-[15px] placeholder:text-[#52627c]"
        />
        <button
          type="submit"
          aria-label="Search"
          className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-ink"
        >
          <Search className="size-4" aria-hidden />
        </button>
      </div>

      <ul
        id={listId}
        role="listbox"
        aria-label="Search suggestions"
        hidden={!expanded}
        className="absolute inset-x-0 top-[calc(100%+6px)] z-50 max-h-[70vh] overflow-y-auto rounded-xl border bg-card p-1.5 shadow-lg"
      >
        {options.map((option, index) => (
          <li
            key={option.href}
            id={optionId(index)}
            role="option"
            aria-selected={index === active}
            // Keep focus in the box so the list does not close before the click lands.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => go(option.href)}
            onMouseMove={() => setActive(index)}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm",
              index === active && "bg-secondary",
              option.kind === "all" && "mt-1 border-t pt-2.5 font-semibold text-blue-700",
            )}
          >
            {option.kind === "category" && (
              <>
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary">
                  <LayoutGrid className="size-5 text-primary" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{option.name}</span>
                  <span className="block text-xs text-muted-foreground">Category</span>
                </span>
              </>
            )}
            {option.kind === "product" && (
              <>
                <Image src={imageUrl(option.image)} alt="" width={40} height={40} className="size-10 shrink-0 rounded-md bg-secondary object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{option.name}</span>
                  {option.size && <span className="block text-xs text-muted-foreground">{option.size}</span>}
                </span>
                <span className="tabular shrink-0 font-semibold">{formatPrice(option.price)}</span>
              </>
            )}
            {option.kind === "all" && option.name}
          </li>
        ))}
      </ul>
      <p className="sr-only" role="status" aria-live="polite">
        {expanded ? (productCount === 0 && data.categories.length === 0 ? "No suggestions" : `${productCount} ${productCount === 1 ? "product" : "products"} suggested`) : ""}
      </p>
    </form>
  );
}
