"use client";

import Link from "next/link";
import { Heart, ShoppingBag, User } from "lucide-react";
import { useShop } from "@/components/providers/shop-provider";

const action =
  "relative inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium hover:bg-secondary";

/** Wishlist, account and cart links. They read the browser session, so the header itself stays static. */
export function HeaderActions() {
  const { ready, userId, count, wishlist } = useShop();

  return (
    <div className="ml-auto flex items-center md:ml-0">
      <Link href="/wishlist" className={`${action} hidden sm:inline-flex`} aria-label={`Wishlist, ${wishlist.length} saved`}>
        <Heart className="size-5" aria-hidden />
        <span className="hidden lg:inline">Wishlist</span>
      </Link>
      <Link href={userId ? "/account" : "/login"} className={action}>
        <User className="size-5" aria-hidden />
        <span className="hidden sm:inline">{ready && userId ? "Account" : "Sign in"}</span>
        <span className="sr-only sm:hidden">{ready && userId ? "Account" : "Sign in"}</span>
      </Link>
      <Link href="/cart" className={action} aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}>
        <ShoppingBag className="size-5" aria-hidden />
        <span className="hidden sm:inline">Cart</span>
        {ready && count > 0 && (
          <span className="tabular absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-tag px-1 text-xs font-bold text-tag-foreground sm:static">
            {count}
          </span>
        )}
      </Link>
    </div>
  );
}
