import type { Metadata } from "next";
import { WishlistView } from "@/components/shop/wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <div className="shell py-8">
      <h1 className="mb-6 text-3xl font-bold sm:text-4xl">Your wishlist</h1>
      <WishlistView />
    </div>
  );
}
