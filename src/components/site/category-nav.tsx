"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type NavCategory = { id: number; name: string; slug: string };

const tab = "block whitespace-nowrap border-b-[3px] border-transparent px-3.5 py-3 text-sm font-semibold text-foreground hover:text-blue-700 hover:no-underline";
const on = "border-primary text-blue-700";

function Tabs({ categories, pathname }: { categories: NavCategory[]; pathname: string | null }) {
  return (
    <nav aria-label="Categories" className="border-t border-[var(--glass-line)]">
      <ul className="shell no-scrollbar flex gap-1 overflow-x-auto">
        <li>
          <Link href="/shop" aria-current={pathname === "/shop" ? "page" : undefined} className={cn(tab, pathname === "/shop" && on)}>
            All products
          </Link>
        </li>
        {categories.map((category) => {
          const href = `/category/${category.slug}`;
          return (
            <li key={category.id}>
              <Link href={href} aria-current={pathname === href ? "page" : undefined} className={cn(tab, pathname === href && on)}>
                {category.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ActiveTabs({ categories }: { categories: NavCategory[] }) {
  return <Tabs categories={categories} pathname={usePathname()} />;
}

/**
 * Category tabs under the header. The tab for the page you are on is underlined.
 * Until the address is known (while a page is being prepared) the same tabs show without an underline.
 */
export function CategoryNav({ categories }: { categories: NavCategory[] }) {
  return (
    <Suspense fallback={<Tabs categories={categories} pathname={null} />}>
      <ActiveTabs categories={categories} />
    </Suspense>
  );
}
