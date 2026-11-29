import Link from "next/link";
import { formatPrice } from "@/lib/format";
import type { ProductSize } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Size buttons on the product page. Each size is its own page, so the address, price and stock always match. */
export function SizePicker({ sizes, currentId }: { sizes: ProductSize[]; currentId: number }) {
  if (sizes.length < 2) return null;
  return (
    <nav aria-label="Choose a size" className="mt-6">
      <p className="mb-2 text-sm font-semibold">
        Size: <span className="font-normal text-muted-foreground">{sizes.find((s) => s.id === currentId)?.size_label}</span>
      </p>
      <ul className="flex flex-wrap gap-2">
        {sizes.map((size) => {
          const current = size.id === currentId;
          const soldOut = size.stock <= 0;
          return (
            <li key={size.id}>
              <Link
                href={`/product/${size.slug}`}
                replace
                scroll={false}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-w-24 flex-col rounded-lg border-[1.5px] px-3 py-2 text-left text-sm hover:no-underline",
                  current ? "border-primary bg-accent text-ink" : "border-input bg-card text-ink hover:border-primary",
                  soldOut && !current && "opacity-60",
                )}
              >
                <span className="font-semibold">{size.size_label ?? "Standard"}</span>
                <span className="tabular text-xs text-muted-foreground">{soldOut ? "Out of stock" : formatPrice(size.price)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
