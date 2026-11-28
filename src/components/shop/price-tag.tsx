import { cn } from "@/lib/utils";
import { discountPercent, formatPrice } from "@/lib/format";

/** The yellow shelf-edge tag: selling price, and the MRP with saving when there is a discount. */
export function PriceTag({ mrp, price, size = "sm", className }: { mrp: number; price: number; size?: "sm" | "lg"; className?: string }) {
  const off = discountPercent(mrp, price);
  return (
    <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      <span className={cn("price-tag font-bold", size === "lg" ? "text-2xl" : "text-base")}>
        <span className="sr-only">Price </span>
        {formatPrice(price)}
      </span>
      {off > 0 && (
        <span className={cn("tabular text-muted-foreground", size === "lg" ? "text-base" : "text-xs")}>
          <span className="sr-only">MRP </span>
          <s>{formatPrice(mrp)}</s> <span className="font-semibold text-success">{off}% off</span>
        </span>
      )}
    </div>
  );
}
