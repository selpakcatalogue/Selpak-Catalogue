import Image from "next/image";
import Link from "next/link";
import { Search } from "lucide-react";
import { getCategories, getSettings } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { CategoryNav } from "./category-nav";
import { HeaderActions } from "./header-actions";

function SearchBox({ id, className }: { id: string; className?: string }) {
  return (
    <form action="/shop" role="search" className={className}>
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          id={id}
          name="q"
          type="search"
          placeholder="Search for a product"
          autoComplete="off"
          className="h-11 w-full rounded-full border-[1.5px] border-[var(--glass-line)] bg-white/60 pl-11 pr-4 text-[15px] placeholder:text-[#94A2BA]"
        />
      </div>
    </form>
  );
}

/** Navy strip, then the glass header with logo and search, then the category tabs. Same layout as the first design. */
export async function Header() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const soldBy = settings.seller_name
    ? `Sold by ${settings.seller_name}${settings.seller_city ? `, ${settings.seller_city}` : ""}`
    : settings.free_shipping_min > 0
      ? `Free delivery on orders over ${formatPrice(settings.free_shipping_min)}`
      : (settings.tagline ?? "");

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <div className="bg-navy text-[13px] text-[#C9D6F2]">
        <div className="shell flex justify-between gap-4 py-[7px]">
          <span>{soldBy}</span>
          {settings.support_phone && (
            <span className="hidden sm:inline">
              Help? Call{" "}
              <a href={`tel:${settings.support_phone.replace(/\s+/g, "")}`} className="font-semibold text-white hover:underline">
                {settings.support_phone}
              </a>
            </span>
          )}
        </div>
      </div>

      <header className="glass sticky top-0 z-40">
        <div className="shell flex h-[72px] items-center gap-5">
          <Link href="/" className="flex shrink-0 items-center" aria-label={`${settings.store_name}, home`}>
            <Image src="/logo.png" alt={settings.store_name} width={250} height={208} preload className="h-[52px] w-auto" />
          </Link>
          <SearchBox id="header-search" className="hidden max-w-[520px] flex-1 md:block" />
          <HeaderActions />
        </div>

        <SearchBox id="header-search-mobile" className="shell pb-3 md:hidden" />

        <CategoryNav categories={categories.map(({ id, name, slug }) => ({ id, name, slug }))} />
      </header>
    </>
  );
}
