"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/components/providers/shop-provider";
import { cn } from "@/lib/utils";

export function WishlistButton({ productId, name, withLabel = false, className }: { productId: number; name: string; withLabel?: boolean; className?: string }) {
  const { wishlist, toggleWishlist } = useShop();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const saved = wishlist.includes(productId);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-busy={busy}
      disabled={busy}
      aria-label={withLabel ? undefined : saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      onClick={async () => {
        setBusy(true);
        const result = await toggleWishlist(productId);
        setBusy(false);
        if (result === "login") {
          toast("Sign in to save products to your wishlist.", {
            action: { label: "Sign in", onClick: () => router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`) },
          });
        } else if (result !== "error") {
          toast.success(result === "added" ? "Saved to wishlist" : "Removed from wishlist");
        }
      }}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-70",
        withLabel ? "h-[52px] border-[1.5px] border-primary bg-card px-6 text-blue-700 hover:bg-secondary" : "size-9 bg-card/90 hover:bg-card",
        className,
      )}
    >
      <Heart className={cn("size-4", saved && "fill-destructive text-destructive")} aria-hidden />
      {withLabel && (saved ? "Saved" : "Save for later")}
    </button>
  );
}
