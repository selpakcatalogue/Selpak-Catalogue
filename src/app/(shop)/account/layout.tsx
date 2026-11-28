import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "@/components/account/profile-form";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  const link = "rounded-full px-4 py-2 text-sm font-semibold hover:bg-secondary";
  return (
    <div className="shell py-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <nav aria-label="Account" className="-ml-4 flex flex-wrap gap-1">
          <Link href="/account" className={link}>
            Profile and addresses
          </Link>
          <Link href="/account/orders" className={link}>
            My orders
          </Link>
          <Link href="/wishlist" className={link}>
            Wishlist
          </Link>
        </nav>
        <SignOutButton />
      </div>
      {children}
    </div>
  );
}
