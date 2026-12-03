import { cacheLife } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { getCategories, getSettings } from "@/lib/catalog";
import { POLICY_LINKS } from "@/lib/policies";

async function getCopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

const link = "block py-1 text-[#B9C6E4] hover:text-white";
const heading = "mb-3 text-sm font-semibold text-white";

export async function Footer() {
  const [settings, categories, year] = await Promise.all([getSettings(), getCategories(), getCopyrightYear()]);
  const seller = settings.seller_name ?? settings.store_name;
  const onlineLabel = settings.online_payment_enabled ? (settings.payment_test_mode ? "Online payment (test mode)" : "UPI, cards, net banking") : null;
  const payments = [onlineLabel, settings.cod_enabled ? "Cash on delivery" : null].filter(Boolean).join(", ");

  return (
    <footer className="mt-12 bg-navy text-sm text-[#B9C6E4]">
      <div className="shell grid gap-8 pb-7 pt-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Image src="/logo.png" alt={settings.store_name} width={250} height={208} className="mb-3 h-14 w-auto" />
          <p className="max-w-xs">
            {settings.tagline ?? settings.store_name}
            {settings.seller_name ? `, sold by ${settings.seller_name}${settings.seller_city ? `, ${settings.seller_city}` : ""}.` : ""}
          </p>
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
            Sign in / create account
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

        <nav aria-label="Help">
          <p className={heading}>Help</p>
          <Link href="/contact" className={link}>
            Contact us
          </Link>
          <Link href="/account/orders" className={link}>
            Track order
          </Link>
          {POLICY_LINKS.map((policy) => (
            <Link key={policy.slug} href={`/policies/${policy.slug}`} className={link}>
              {policy.title}
            </Link>
          ))}
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="shell flex flex-wrap justify-between gap-2 py-3.5 text-[13px]">
          <span>
            © {year} {seller}. All rights reserved.
          </span>
          {payments && <span>{payments}</span>}
        </div>
      </div>
    </footer>
  );
}
