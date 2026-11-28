"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Category } from "@/lib/types";

const link = "block rounded-md px-3 py-3 text-base font-medium hover:bg-secondary";

export function MobileMenu({ categories, storeName }: { categories: Category[]; storeName: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="-ml-2 inline-flex size-10 items-center justify-center rounded-full hover:bg-secondary md:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-5" aria-hidden />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-heading text-xl text-rail">{storeName}</SheetTitle>
        </SheetHeader>
        <nav aria-label="Menu" className="px-2 pb-6">
          <Link href="/shop" onClick={close} className={`${link} font-semibold`}>
            All products
          </Link>
          {categories.map((category) => (
            <Link key={category.id} href={`/category/${category.slug}`} onClick={close} className={link}>
              {category.name}
            </Link>
          ))}
          <hr className="my-3" />
          <Link href="/wishlist" onClick={close} className={link}>
            Wishlist
          </Link>
          <Link href="/account/orders" onClick={close} className={link}>
            My orders
          </Link>
          <Link href="/account" onClick={close} className={link}>
            Account
          </Link>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
