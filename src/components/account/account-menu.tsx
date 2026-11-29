"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronRight, Headphones, Heart, LogOut, MapPin, Package, UserRound } from "lucide-react";
import { useShop } from "@/components/providers/shop-provider";
import { cn } from "@/lib/utils";

export const ACCOUNT_LINKS = [
  { href: "/account/orders", label: "My orders", hint: "Track, cancel or view past orders", icon: Package },
  { href: "/account/notifications", label: "Notifications", hint: "Updates about your orders", icon: Bell },
  { href: "/wishlist", label: "Wishlist", hint: "Products you saved for later", icon: Heart },
  { href: "/account/addresses", label: "Saved addresses", hint: "Where we deliver your orders", icon: MapPin },
  { href: "/account/profile", label: "Profile and password", hint: "Name, mobile number and password", icon: UserRound },
  { href: "/contact", label: "Help and support", hint: "Call or message the store", icon: Headphones },
];

/** Left-hand menu of the account area, like the account menu in shopping apps. */
function Unread({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="tabular ml-auto rounded-full bg-destructive px-2 text-xs font-bold text-white">
      {count}
      <span className="sr-only"> unread</span>
    </span>
  );
}

export function AccountMenu({ name, email, unread = 0 }: { name: string; email: string; unread?: number }) {
  const pathname = usePathname();
  const { signOut } = useShop();
  const initial = (name || email || "?").trim().charAt(0).toUpperCase();

  return (
    <aside className="space-y-3">
      <div className="panel flex items-center gap-3 p-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-xl font-bold text-primary-foreground" aria-hidden>
          {initial}
        </span>
        <span className="min-w-0">
          <span className="block text-xs text-muted-foreground">Hello,</span>
          <span className="block truncate font-bold text-ink">{name || "there"}</span>
          <span className="block truncate text-xs text-muted-foreground">{email}</span>
        </span>
      </div>
      <nav aria-label="Account" className="panel hidden overflow-hidden py-1 md:block">
        {ACCOUNT_LINKS.map(({ href, label, icon: Icon }) => {
          const on = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 border-l-[3px] px-4 py-3 text-sm font-medium hover:bg-secondary hover:no-underline",
                on ? "border-primary bg-secondary font-semibold text-blue-700" : "border-transparent text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
              {href === "/account/notifications" && <Unread count={unread} />}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={async () => {
            await signOut();
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign("/");
          }}
          className="flex w-full items-center gap-3 border-l-[3px] border-transparent px-4 py-3 text-left text-sm font-medium text-destructive hover:bg-destructive-soft"
        >
          <LogOut className="size-4 shrink-0" aria-hidden />
          Sign out
        </button>
      </nav>
    </aside>
  );
}

/** The account home on phones: a list of big tappable rows, like the "Account" tab of a shopping app. */
export function AccountTiles({ unread = 0 }: { unread?: number }) {
  const { signOut } = useShop();
  return (
    <ul className="panel divide-y overflow-hidden">
      {ACCOUNT_LINKS.map(({ href, label, hint, icon: Icon }) => (
        <li key={href}>
          <Link href={href} className="flex items-center gap-4 px-4 py-4 hover:bg-secondary hover:no-underline">
            <Icon className="size-5 shrink-0 text-primary" aria-hidden />
            <span className="flex-1">
              <span className="block font-semibold text-ink">{label}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </span>
            {href === "/account/notifications" && <Unread count={unread} />}
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={async () => {
            await signOut();
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign("/");
          }}
          className="flex w-full items-center gap-4 px-4 py-4 text-left font-semibold text-destructive hover:bg-destructive-soft"
        >
          <LogOut className="size-5 shrink-0" aria-hidden />
          Sign out
        </button>
      </li>
    </ul>
  );
}
