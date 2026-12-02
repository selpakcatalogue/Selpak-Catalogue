import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

const FIVE = [1, 2, 3, 4, 5];

/** Five stars filled up to `value` (0 to 5, halves and tenths included). Decoration only: say the number in text next to it. */
export function Stars({ value, size = 16, className }: { value: number; size?: number; className?: string }) {
  const filled = `${Math.max(0, Math.min(100, (value / 5) * 100))}%`;
  return (
    <span className={cn("relative inline-flex align-middle", className)} aria-hidden>
      <span className="flex text-[#D5DCE8]">
        {FIVE.map((n) => (
          <Star key={n} size={size} fill="currentColor" strokeWidth={0} className="shrink-0" />
        ))}
      </span>
      <span className="absolute inset-y-0 left-0 flex overflow-hidden text-[#E8A100]" style={{ width: filled }}>
        {FIVE.map((n) => (
          <Star key={n} size={size} fill="currentColor" strokeWidth={0} className="shrink-0" />
        ))}
      </span>
    </span>
  );
}

/** "4.5" for a rating, always with one decimal. */
export function ratingText(value: number): string {
  return value.toFixed(1);
}

/** The small rating line on a product card: ★ 4.5 (12). Renders nothing until the product has a review. */
export function RatingLine({ average, count, className }: { average: number | null; count: number; className?: string }) {
  if (!average || count <= 0) return null;
  return (
    <p className={cn("tabular flex items-center gap-1 text-[12px] font-semibold text-ink", className)}>
      <Star size={13} fill="currentColor" strokeWidth={0} className="text-[#E8A100]" aria-hidden />
      <span aria-hidden>
        {ratingText(average)} <span className="font-medium text-muted-foreground">({count})</span>
      </span>
      <span className="sr-only">
        Rated {ratingText(average)} out of 5 by {count} {count === 1 ? "customer" : "customers"}
      </span>
    </p>
  );
}
