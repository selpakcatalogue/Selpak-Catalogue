import type { createClient } from "@/lib/supabase/client";
import type { ProductSummary } from "@/lib/types";

/** Live product details for the cart and wishlist (current price and stock, straight from the database). */
export async function fetchProductsByIds(
  supabase: ReturnType<typeof createClient>,
  ids: number[],
): Promise<ProductSummary[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("products")
    .select("id, name, slug, size_label, mrp, price, stock, badge, rating_avg, rating_count, brands(name), product_images(path, alt, sort_order)")
    .in("id", ids)
    .eq("is_active", true)
    .is("deleted_at", null);
  if (error) throw new Error(error.message);
  return data.map((row) => {
    const first = [...row.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      size_label: row.size_label,
      mrp: Number(row.mrp),
      price: Number(row.price),
      stock: row.stock,
      badge: row.badge,
      brand: row.brands?.name ?? null,
      image: first ? { path: first.path, alt: first.alt } : null,
      other_sizes: 0,
      rating_avg: row.rating_avg === null ? null : Number(row.rating_avg),
      rating_count: row.rating_count,
    };
  });
}

/** Delivery charge for a given basket value, using the store's rules. */
export function shippingFor(subtotal: number, shippingFee: number, freeShippingMin: number, hasItems = subtotal > 0): number {
  if (!hasItems) return 0;
  return freeShippingMin > 0 && subtotal >= freeShippingMin ? 0 : shippingFee;
}
