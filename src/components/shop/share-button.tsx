"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";

/**
 * Share a product. On a phone this opens the phone's own share sheet (WhatsApp, messages and so on);
 * elsewhere it copies the link. Nothing is sent anywhere by the store.
 */
export function ShareButton({ title, path }: { title: string; path: string }) {
  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: title, url });
      } catch {
        // The shopper closed the share sheet. Nothing to do.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast(url, { description: "Copy this link to share the product." });
    }
  }

  return (
    <button type="button" onClick={share} className="inline-flex h-[52px] items-center justify-center gap-2 rounded-full border-[1.5px] border-input bg-card px-6 text-sm font-semibold text-ink hover:bg-secondary">
      <Share2 size={18} aria-hidden />
      Share
    </button>
  );
}
