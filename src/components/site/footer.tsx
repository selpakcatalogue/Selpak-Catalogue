import Link from "next/link";
import { getCategories, getSettings } from "@/lib/catalog";

export async function Footer() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const link = "text-sm text-white/80 hover:text-white hover:underline";

  return (
    <footer className="mt-16 bg-rail text-white">
      <div className="shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <p className="font-heading text-2xl font-bold">{settings.store_name}</p>
          {settings.tagline && <p className="mt-2 max-w-sm text-sm text-white/80">{settings.tagline}</p>}
          {(settings.support_phone || settings.support_email) && (
            <div className="mt-5 space-y-1 text-sm">
              <p className="font-semibold">Need help with an order?</p>
              {settings.support_phone && (
                <p>
                  <a href={`tel:${settings.support_phone.replace(/\s+/g, "")}`} className={link}>
                    {settings.support_phone}
                  </a>
                </p>
              )}
              {settings.support_email && (
                <p>
                  <a href={`mailto:${settings.support_email}`} className={link}>
                    {settings.support_email}
                  </a>
                </p>
              )}
            </div>
          )}
        </div>

        <nav aria-label="Shop by category">
          <p className="mb-3 text-sm font-semibold">Shop</p>
          <ul className="space-y-2">
            <li>
              <Link href="/shop" className={link}>
                All products
              </Link>
            </li>
            {categories.map((category) => (
              <li key={category.id}>
                <Link href={`/category/${category.slug}`} className={link}>
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Your account">
          <p className="mb-3 text-sm font-semibold">Your account</p>
          <ul className="space-y-2">
            <li>
              <Link href="/account/orders" className={link}>
                My orders
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className={link}>
                Wishlist
              </Link>
            </li>
            <li>
              <Link href="/cart" className={link}>
                Cart
              </Link>
            </li>
            <li>
              <Link href="/account" className={link}>
                Profile and addresses
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
