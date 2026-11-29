import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/account", "/checkout", "/cart", "/wishlist", "/login", "/register", "/forgot-password", "/auth"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
