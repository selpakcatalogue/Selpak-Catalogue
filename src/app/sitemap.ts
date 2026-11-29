import type { MetadataRoute } from "next";
import { getAllProductSlugs, getCategories } from "@/lib/catalog";
import { SITE_URL } from "@/lib/env";
import { POLICY_LINKS } from "@/lib/policies";

/** Lists every public page for search engines. It follows the catalogue, so new products appear by themselves. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([getCategories(), getAllProductSlugs()]);
  return [
    { url: `${SITE_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/shop`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/categories`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/contact`, changeFrequency: "monthly", priority: 0.4 },
    ...POLICY_LINKS.map((policy) => ({ url: `${SITE_URL}/policies/${policy.slug}`, changeFrequency: "monthly" as const, priority: 0.3 })),
    ...categories.map((category) => ({ url: `${SITE_URL}/category/${category.slug}`, changeFrequency: "daily" as const, priority: 0.8 })),
    ...products.map((product) => ({ url: `${SITE_URL}/product/${product.slug}`, lastModified: product.updated_at, changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}
