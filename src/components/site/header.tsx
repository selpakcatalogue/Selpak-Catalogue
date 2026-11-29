import Link from "next/link";
import { Search } from "lucide-react";
import { getCategories, getSettings } from "@/lib/catalog";
import { HeaderActions } from "./header-actions";
import { MobileMenu } from "./mobile-menu";

/** Site header. The bottom edge is the first shelf rail; category links hang above it like aisle signs. */
export async function Header() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);

  return (
    <header className="sticky top-0 z-40 bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <div className="shell flex h-16 items-center gap-3">
        <MobileMenu categories={categories} storeName={settings.store_name} />
        <Link href="/" className="whitespace-nowrap font-heading text-lg font-bold tracking-tight text-rail sm:text-2xl">
          {settings.store_name}
        </Link>

        <form action="/shop" role="search" className="ml-auto hidden max-w-md flex-1 md:block">
          <label htmlFor="header-search" className="sr-only">
            Search products
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              id="header-search"
              name="q"
              type="search"
              placeholder="Search for a product"
              autoComplete="off"
              className="h-10 w-full rounded-full border border-input bg-secondary pl-9 pr-4 text-sm placeholder:text-muted-foreground focus:bg-background"
            />
          </div>
        </form>

        <HeaderActions />
      </div>

      <nav aria-label="Categories" className="shelf hidden md:block">
        <ul className="shell flex gap-1 overflow-x-auto">
          <li>
            <Link href="/shop" className="block whitespace-nowrap px-3 py-2.5 text-sm font-semibold hover:text-primary">
              All products
            </Link>
          </li>
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/category/${category.slug}`}
                className="block whitespace-nowrap px-3 py-2.5 text-sm font-medium text-foreground/80 hover:text-primary"
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="shelf md:hidden">
        <form action="/shop" role="search" className="shell pb-3">
          <label htmlFor="header-search-mobile" className="sr-only">
            Search products
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              id="header-search-mobile"
              name="q"
              type="search"
              placeholder="Search for a product"
              autoComplete="off"
              className="h-10 w-full rounded-full border border-input bg-secondary pl-9 pr-4 text-base placeholder:text-muted-foreground focus:bg-background"
            />
          </div>
        </form>
      </div>
    </header>
  );
}
