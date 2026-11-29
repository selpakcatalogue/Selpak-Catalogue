import { cn } from "@/lib/utils";
import { discountPercent, formatPrice } from "@/lib/format";

/** Price as in the first design: bold price, a small line under it. With a discount the line shows MRP and the saving. */
export function PriceTag({ mrp, price, size = "sm", className }: { mrp: number; price: number; size?: "sm" | "lg"; className?: string }) {
  const off = discountPercent(mrp, price);
  return (
    <div className={className}>
      <span className={cn("price-tag block", size === "lg" ? "text-[32px] leading-tight" : "text-lg leading-tight")}>
        <span className="sr-only">Price </span>
        {formatPrice(price)}
      </span>
      <span className={cn("tabular block font-medium text-muted-foreground", size === "lg" ? "mt-1 text-sm" : "text-[11px]")}>
        {off > 0 ? (
          <>
            <span className="sr-only">MRP </span>
            <s>{formatPrice(mrp)}</s> <span className="font-bold text-success">{off}% off</span>
          </>
        ) : (
          "MRP incl. taxes"
        )}
      </span>
    </div>
  );
}
