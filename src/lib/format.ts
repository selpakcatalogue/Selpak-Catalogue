import { PRODUCT_IMAGES_BUCKET, SUPABASE_URL } from "@/lib/env";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

/** ₹1,040 — paise are shown only when they are not zero. */
export function formatPrice(amount: number): string {
  return Number.isInteger(amount) ? inr.format(amount) : inrPaise.format(amount);
}

/** Whole-number discount percent, or 0 when the product is sold at MRP. */
export function discountPercent(mrp: number, price: number): number {
  if (!(mrp > 0) || price >= mrp) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

/**
 * Turns a stored image path into a URL.
 * Paths starting with "/" ship with the site (the first catalogue);
 * everything else is a file the admin uploaded to Supabase Storage.
 */
export function imageUrl(path: string | null | undefined): string {
  if (!path) return "/placeholder.svg";
  if (path.startsWith("/") || path.startsWith("http")) return path;
  return `${SUPABASE_URL}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/${path}`;
}

const dateTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});
const dateOnly = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** ISO timestamp for "this many days before now", for date filters in reports. */
export function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

export function formatDate(iso: string): string {
  return dateOnly.format(new Date(iso));
}

/** "Toilet Roll 3 Ply" + "12 rolls" → "Toilet Roll 3 Ply, 12 rolls" */
export function productTitle(name: string, sizeLabel?: string | null): string {
  return sizeLabel ? `${name}, ${sizeLabel}` : name;
}

/** Makes a URL slug from any text: "Dish Wash Gel 500ml" → "dish-wash-gel-500ml" */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
