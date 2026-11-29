"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu } from "lucide-react";
import { cn } from "@/lib/utils";

type NavCategory = { id: number; name: string; slug: string };
export type NavGroup = NavCategory & { children: NavCategory[] };

const tab = "block whitespace-nowrap border-b-[3px] border-transparent px-3.5 py-3 text-sm font-semibold text-foreground hover:text-blue-700 hover:no-underline";
const on = "border-primary text-blue-700";

/** Desktop "All categories" button: opens a panel with every main category and its subcategories. */
function AllCategories({ groups, pathname }: { groups: NavGroup[]; pathname: string | null }) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Close when the page changes, on Escape, and on a click outside.
  const [shownFor, setShownFor] = useState(pathname);
  if (shownFor !== pathname) {
    setShownFor(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onClick = (event: MouseEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div ref={wrapper} className="hidden shrink-0 md:block">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="all-categories-panel"
        onClick={() => setOpen((v) => !v)}
        className={cn(tab, "flex items-center gap-1.5", open && on)}
      >
        <Menu className="size-4" aria-hidden />
        All categories
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div
        id="all-categories-panel"
        hidden={!open}
        className="absolute inset-x-0 top-full z-50 border-t border-[var(--glass-line)] bg-card shadow-lg"
      >
        <div className="shell grid max-h-[70vh] grid-cols-3 gap-x-8 gap-y-6 overflow-y-auto py-6 lg:grid-cols-4">
          {groups.map((group) => (
            <div key={group.id}>
              <Link href={`/category/${group.slug}`} className="font-bold text-ink hover:text-blue-700">
                {group.name}
              </Link>
              {group.children.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {group.children.map((child) => (
                    <li key={child.id}>
                      <Link href={`/category/${child.slug}`} className="text-sm text-muted-foreground hover:text-blue-700">
                        {child.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          <div>
            <Link href="/shop" className="font-bold text-ink hover:text-blue-700">
              All products
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function Tabs({ groups, pathname }: { groups: NavGroup[]; pathname: string | null }) {
  // A main category's tab is underlined on its own page and on its subcategories' pages.
  const current = (group: NavGroup) =>
    pathname === `/category/${group.slug}` || group.children.some((c) => pathname === `/category/${c.slug}`);
  return (
    <nav aria-label="Categories" className="relative border-t border-[var(--glass-line)]">
      <div className="shell flex">
        <AllCategories groups={groups} pathname={pathname} />
        <ul className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto">
          <li>
            <Link href="/shop" aria-current={pathname === "/shop" ? "page" : undefined} className={cn(tab, pathname === "/shop" && on)}>
              All products
            </Link>
          </li>
          {groups.map((group) => {
            const href = `/category/${group.slug}`;
            return (
              <li key={group.id}>
                <Link href={href} aria-current={pathname === href ? "page" : undefined} className={cn(tab, current(group) && on)}>
                  {group.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

function ActiveTabs({ groups }: { groups: NavGroup[] }) {
  return <Tabs groups={groups} pathname={usePathname()} />;
}

/**
 * Category tabs under the header (main categories only) and, on larger screens, an
 * "All categories" panel that also lists the subcategories.
 * Until the address is known (while a page is being prepared) the same tabs show without an underline.
 */
export function CategoryNav({ groups }: { groups: NavGroup[] }) {
  return (
    <Suspense fallback={<Tabs groups={groups} pathname={null} />}>
      <ActiveTabs groups={groups} />
    </Suspense>
  );
}
