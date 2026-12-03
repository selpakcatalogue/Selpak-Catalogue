"use client";

import { useState } from "react";
import Link from "next/link";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { MAX_QUANTITY, useShop } from "@/components/providers/shop-provider";
import { cn } from "@/lib/utils";

/** Plus / minus control. Used in the cart, on the product page and on cards once an item is in the cart. */
export function QuantityStepper({
  value,
  max,
  onChange,
  label,
  size = "md",
  className,
}: {
  value: number;
  max: number;
  onChange: (next: number) => void;
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const step = cn(
    "grid h-full place-items-center rounded-full text-blue-700 hover:bg-secondary disabled:opacity-40 disabled:hover:bg-transparent",
    size === "sm" ? "w-[34px]" : "w-[42px]",
  );
  return (
    <div className={cn("inline-flex items-center rounded-full border-[1.5px] border-input bg-white", size === "sm" ? "h-9" : "h-11", className)} role="group" aria-label={label}>
      <button type="button" className={step} onClick={() => onChange(value - 1)} aria-label="Decrease quantity">
        <Minus className="size-4" aria-hidden />
      </button>
      <span className="tabular min-w-[30px] text-center text-sm font-bold text-ink" aria-live="polite">
        {value}
      </span>
      <button type="button" className={step} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/**
 * "Add" on a product card, "Add to cart" on the product page.
 * Once the product is in the cart it turns into the quantity stepper.
 */
export function AddToCart({
  productId,
  name,
  stock,
  size = "sm",
}: {
  productId: number;
  name: string;
  stock: number;
  size?: "sm" | "lg";
}) {
  const { lines, add, setQuantity } = useShop();
  const [busy, setBusy] = useState(false);
  const inCart = lines[productId] ?? 0;
  const max = Math.min(stock, MAX_QUANTITY);

  if (stock <= 0) {
    return (
      <p className={cn("font-semibold text-destructive", size === "lg" ? "text-base" : "text-[13px]")} role="status">
        Out of stock
      </p>
    );
  }

  if (inCart > 0) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={inCart} max={max} size={size === "lg" ? "md" : "sm"} label={`Quantity of ${name}`} onChange={(next) => void setQuantity(productId, next)} />
        {size === "lg" && (
          <Link href="/cart" className="text-sm font-semibold text-primary hover:underline">
            View cart
          </Link>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={busy}
      aria-label={size === "lg" ? `Add to cart — ${name}` : `Add ${name} to cart`}
      onClick={async () => {
        setBusy(true);
        const saved = await add(productId, 1);
        setBusy(false);
        if (saved) toast.success(`Added to cart: ${name}`);
      }}
      className={cn(
        "inline-flex items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground transition-colors hover:bg-blue-700 active:translate-y-px disabled:opacity-60",
        size === "lg" ? "h-[52px] px-7 text-base" : "h-9 px-3.5 text-sm",
      )}
    >
      {size === "lg" ? "Add to cart" : "Add"}
    </button>
  );
}
