// Public Supabase settings. Both values are safe in the browser; RLS protects the data.
// Never add a secret key here.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  throw new Error(
    "Supabase settings are missing. Copy .env.example to .env.local and fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
  );
}

/**
 * The site's public address, used for links in the sitemap and for search engines.
 * Set NEXT_PUBLIC_SITE_URL once the store has its own domain. Until then, on Vercel the
 * project's production address is used automatically.
 */
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? (vercelHost ? `https://${vercelHost}` : "http://localhost:3000")).replace(/\/$/, "");
export const PRODUCT_IMAGES_BUCKET = "product-images";

/**
 * The admin panel's own address (host only, for example "office-q7m4.vercel.app" or
 * "admin.localhost:3200"). Server-only: it is never sent to the browser or written in the store.
 * When set, the admin panel opens only on this address, the store's address answers /admin with
 * "page not found", and this address shows nothing but the admin panel.
 * When empty (local development), the admin panel stays at /admin on the same address.
 */
export const ADMIN_HOST = (process.env.ADMIN_HOST ?? "").trim().toLowerCase();
