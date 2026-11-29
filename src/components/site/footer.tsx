import Link from "next/link";
import { getCategories, getSettings } from "@/lib/catalog";

const link = "block py-1 text-[#B9C6E4] hover:text-white hover:no-underline";
const heading = "mb-3 text-sm font-semibold text-white";

export async function Footer() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const payments = [settings.online_payment_enabled ? "UPI, cards, net banking" : null, settings.cod_enabled ? "Cash on delivery" : null].filter(Boolean).join(", ");

  return (
    <footer className="mt-12 bg-navy text-sm text-[#B9C6E4]">
      <div className="shell grid gap-8 pb-7 pt-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <p className="font-heading text-2xl font-bold text-white">{settings.store_name}</p>
          {settings.tagline && <p className="mt-3 max-w-xs">{settings.tagline}</p>}
        </div>

        <nav aria-label="Shop by category">
          <p className={heading}>Shop</p>
          <Link href="/shop" className={link}>
            All products
          </Link>
          {categories.map((category) => (
            <Link key={category.id} href={`/category/${category.slug}`} className={link}>
              {category.name}
            </Link>
          ))}
        </nav>

        <nav aria-label="My account">
          <p className={heading}>My account</p>
          <Link href="/login" className={link}>
            Login / sign up
          </Link>
          <Link href="/account/orders" className={link}>
            My orders
          </Link>
          <Link href="/wishlist" className={link}>
            Wishlist
          </Link>
          <Link href="/cart" className={link}>
            Cart
          </Link>
        </nav>

        <div>
          <p className={heading}>Help</p>
          <p className="py-1">Cancel any order before it is packed.</p>
          {settings.support_phone && (
            <a href={`tel:${settings.support_phone.replace(/\s+/g, "")}`} className={link}>
              Call {settings.support_phone}
            </a>
          )}
          {settings.support_email && (
            <a href={`mailto:${settings.support_email}`} className={link}>
              {settings.support_email}
            </a>
          )}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="shell flex flex-wrap justify-between gap-2 py-3.5 text-[13px]">
          <span>{settings.store_name}. All rights reserved.</span>
          {payments && <span>{payments}</span>}
        </div>
      </div>
    </footer>
  );
}
