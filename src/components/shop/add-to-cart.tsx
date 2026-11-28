"use client";

import { useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { MAX_QUANTITY, useShop } from "@/components/providers/shop-provider";
import { cn } from "@/lib/utils";

const stepButton =
  "grid size-10 place-items-center rounded-full text-foreground hover:bg-accent disabled:opacity-40 disabled:hover:bg-transparent";

/** Plus / minus control. Used in the cart, on the product page and on tiles once an item is in the cart. */
export function QuantityStepper({
  value,
  max,
  onChange,
  label,
  className,
}: {
  value: number;
  max: number;
  onChange: (next: number) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex items-center rounded-full border border-input bg-background", className)} role="group" aria-label={label}>
      <button type="button" className={stepButton} onClick={() => onChange(value - 1)} aria-label="Decrease quantity">
        <Minus className="size-4" aria-hidden />
      </button>
      <span className="tabular min-w-8 text-center text-sm font-semibold" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className={stepButton}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Increase quantity"
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/**
 * "Add to cart" on a product tile or product page.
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
      <p className={cn("font-semibold text-destructive", size === "lg" ? "text-base" : "text-sm")} role="status">
        Out of stock
      </p>
    );
  }

  if (inCart > 0) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper
          value={inCart}
          max={max}
          label={`Quantity of ${name}`}
          onChange={(next) => void setQuantity(productId, next)}
        />
        {size === "lg" && (
          <Link href="/cart" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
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
      aria-label={`Add ${name} to cart`}
      onClick={async () => {
        setBusy(true);
        await add(productId, 1);
        setBusy(false);
        toast.success(`Added to cart: ${name}`);
      }}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60",
        size === "lg" ? "h-12 px-8 text-base" : "h-10 px-4 text-sm",
      )}
    >
      <ShoppingBag className="size-4" aria-hidden />
      Add to cart
    </button>
  );
}
