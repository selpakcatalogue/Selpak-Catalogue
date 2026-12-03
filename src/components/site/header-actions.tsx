"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Home, LayoutGrid, ShoppingCart, User } from "lucide-react";
import { useShop } from "@/components/providers/shop-provider";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

const action = "relative inline-flex h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-ink hover:bg-secondary hover:no-underline";

function CartCount({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cn("tabular grid h-[18px] min-w-[18px] place-items-center rounded-full bg-tag px-[5px] text-[11px] font-bold text-tag-foreground", className)}>
      {count}
    </span>
  );
}

/** Wishlist, login and cart links. They read the browser session, so the header itself stays static. */
export function HeaderActions() {
  const shop = useShop();
  const ready = useHydrated() && shop.ready;
  const { userId, count, wishlist } = shop;
  const signedIn = ready && Boolean(userId);

  return (
    <div className="ml-auto flex items-center gap-1">
      <Link href="/wishlist" className={`${action} hidden sm:inline-flex`} aria-label={`Wishlist, ${ready ? wishlist.length : 0} saved`}>
        <Heart className="size-[22px]" aria-hidden />
        <span className="hidden lg:inline">Wishlist</span>
      </Link>
      <Link href={signedIn ? "/account" : "/login"} className={action}>
        <User className="size-[22px]" aria-hidden />
        <span className="hidden sm:inline">{signedIn ? "Account" : "Sign in"}</span>
        <span className="sr-only sm:hidden">{signedIn ? "Account" : "Sign in"}</span>
      </Link>
      <Link href="/cart" className={action} aria-label={`Cart, ${ready ? count : 0} ${ready && count === 1 ? "item" : "items"}`}>
        <ShoppingCart className="size-[22px]" aria-hidden />
        <span className="hidden sm:inline">Cart</span>
        {ready && count > 0 && <CartCount count={count} className="absolute left-6 top-1" />}
      </Link>
    </div>
  );
}

/** Phone-only bar fixed to the bottom of the screen: Home, Categories, Wishlist, Cart, Account. */
export function BottomNav() {
  const shop = useShop();
  const ready = useHydrated() && shop.ready;
  const { userId, count, wishlist } = shop;
  const pathname = usePathname();
  const items = [
    { href: "/", label: "Home", icon: Home, active: pathname === "/" },
    { href: "/categories", label: "Categories", icon: LayoutGrid, active: pathname.startsWith("/categories") || pathname.startsWith("/category/") || pathname.startsWith("/shop") },
    { href: "/wishlist", label: "Wishlist", icon: Heart, active: pathname.startsWith("/wishlist") },
    { href: "/cart", label: "Cart", icon: ShoppingCart, active: pathname.startsWith("/cart") },
    { href: ready && userId ? "/account" : "/login", label: "Account", icon: User, active: pathname.startsWith("/account") || pathname === "/login" },
  ];

  return (
    <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-40 border-t bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-5">
        {items.map(({ href, label, icon: Icon, active }) => (
          <li key={label}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn("relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold hover:no-underline", active ? "text-blue-700" : "text-muted-foreground")}
            >
              <Icon className="size-5" aria-hidden />
              {label}
              {label === "Cart" && ready && count > 0 && <CartCount count={count} className="absolute left-1/2 top-1.5 ml-1" />}
              {label === "Wishlist" && ready && wishlist.length > 0 && <span className="sr-only">, {wishlist.length} saved</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
